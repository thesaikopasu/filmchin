import { createClient, type Client } from "@libsql/client";

/**
 * Filmchin accounts database.
 *
 * Local development uses a plain SQLite file, so login works with no
 * account anywhere. In production set DATABASE_URL (and
 * DATABASE_AUTH_TOKEN) to a free Turso/libSQL database; the server talks to
 * it, so Iranian users only ever connect to filmchin's own domain.
 */

let client: Client | null = null;
let schemaReady: Promise<void> | null = null;

export function databaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL) || process.env.NODE_ENV !== "production";
}

function getClient(): Client {
  if (client) return client;
  const url =
    process.env.DATABASE_URL ??
    (process.env.NODE_ENV === "production" ? null : "file:filmchin.db");
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }
  client = createClient({
    url,
    authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
  });
  return client;
}

async function migrateUsersTable(db: Client): Promise<void> {
  // Login is email-OTP only; older local databases have a NOT NULL
  // password_hash column. Rebuild the table without it, keeping users
  // (and, with foreign_keys off during the rebuild, their sessions and
  // seen films).
  const info = await db.execute("PRAGMA table_info(users)");
  const hasPassword = info.rows.some((row) => String(row.name) === "password_hash");
  if (!hasPassword) return;
  await db.execute("PRAGMA foreign_keys = OFF");
  try {
    await db.batch(
      [
        `CREATE TABLE users_new (
           id INTEGER PRIMARY KEY AUTOINCREMENT,
           email TEXT NOT NULL UNIQUE,
           created_at INTEGER NOT NULL
         )`,
        "INSERT INTO users_new (id, email, created_at) SELECT id, email, created_at FROM users",
        "DROP TABLE users",
        "ALTER TABLE users_new RENAME TO users",
      ],
      "write",
    );
  } finally {
    await db.execute("PRAGMA foreign_keys = ON");
  }
}

export async function getDb(): Promise<Client> {
  const db = getClient();
  schemaReady ??= (async () => {
    await db.execute(
      `CREATE TABLE IF NOT EXISTS users (
         id INTEGER PRIMARY KEY AUTOINCREMENT,
         email TEXT NOT NULL UNIQUE,
         created_at INTEGER NOT NULL
       )`,
    );
    await migrateUsersTable(db);
    await db.batch(
      [
        `CREATE TABLE IF NOT EXISTS sessions (
           token_hash TEXT PRIMARY KEY,
           user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
           expires_at INTEGER NOT NULL
         )`,
        `CREATE TABLE IF NOT EXISTS seen_movies (
           user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
           movie_id INTEGER NOT NULL,
           title TEXT NOT NULL,
           poster_path TEXT,
           year TEXT NOT NULL DEFAULT '',
           added_at INTEGER NOT NULL,
           PRIMARY KEY (user_id, movie_id)
         )`,
        `CREATE TABLE IF NOT EXISTS otp_codes (
           id INTEGER PRIMARY KEY AUTOINCREMENT,
           email TEXT NOT NULL,
           code_hash TEXT NOT NULL,
           expires_at INTEGER NOT NULL,
           attempts INTEGER NOT NULL DEFAULT 0,
           created_at INTEGER NOT NULL,
           used_at INTEGER
         )`,
        "CREATE INDEX IF NOT EXISTS otp_codes_email_created ON otp_codes (email, created_at)",
        `CREATE TABLE IF NOT EXISTS bot_events (
           id INTEGER PRIMARY KEY AUTOINCREMENT,
           created_at INTEGER NOT NULL,
           action TEXT NOT NULL,
           ip_hash TEXT NOT NULL,
           subnet_hash TEXT NOT NULL,
           device_hash TEXT NOT NULL,
           score INTEGER NOT NULL,
           outcome TEXT NOT NULL
         )`,
        "CREATE INDEX IF NOT EXISTS bot_events_created ON bot_events (created_at)",
        "CREATE INDEX IF NOT EXISTS bot_events_ip_created ON bot_events (ip_hash, created_at)",
        "CREATE INDEX IF NOT EXISTS bot_events_device_created ON bot_events (device_hash, created_at)",
        `CREATE TABLE IF NOT EXISTS bot_challenges (
           id_hash TEXT PRIMARY KEY,
           action TEXT NOT NULL,
           difficulty INTEGER NOT NULL,
           ip_hash TEXT NOT NULL,
           device_hash TEXT NOT NULL,
           fallback_answer_hash TEXT NOT NULL,
           created_at INTEGER NOT NULL,
           expires_at INTEGER NOT NULL,
           used_at INTEGER
         )`,
        "CREATE INDEX IF NOT EXISTS bot_challenges_expires ON bot_challenges (expires_at)",
        `CREATE TABLE IF NOT EXISTS api_rate_limits (
           bucket_key TEXT PRIMARY KEY,
           window_start INTEGER NOT NULL,
           request_count INTEGER NOT NULL,
           expires_at INTEGER NOT NULL
         )`,
        "CREATE INDEX IF NOT EXISTS api_rate_limits_expires ON api_rate_limits (expires_at)",
      ],
      "write",
    );
  })();
  await schemaReady;
  return db;
}
