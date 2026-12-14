import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";

export const SESSION_COOKIE = "filmchin-session";
const SESSION_DAYS = 30;

/** Email one-time-code parameters. */
export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_PER_HOUR = 5;

export interface User {
  id: number;
  email: string;
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Create a session row and set the httpOnly cookie. Only the hash is stored. */
export async function startSession(userId: number): Promise<void> {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  await db.execute({
    sql: "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
    args: [tokenHash(token), userId, expiresAt],
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.execute({
      sql: "DELETE FROM sessions WHERE token_hash = ?",
      args: [tokenHash(token)],
    });
  }
  jar.delete(SESSION_COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT users.id, users.email, sessions.expires_at
          FROM sessions JOIN users ON users.id = sessions.user_id
          WHERE sessions.token_hash = ?`,
    args: [tokenHash(token)],
  });
  const row = result.rows[0];
  if (!row) return null;
  if (Number(row.expires_at) < Date.now()) {
    await db.execute({
      sql: "DELETE FROM sessions WHERE token_hash = ?",
      args: [tokenHash(token)],
    });
    return null;
  }
  return { id: Number(row.id), email: String(row.email) };
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

/** Accept Persian/Arabic digits too, and keep only a 6-digit code. */
export function normalizeCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/\D/g, "");
  return code.length === 6 ? code : null;
}

export function generateOtpCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

/** Salted hash, so the database never holds a usable code. */
export function hashOtpCode(email: string, code: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = createHash("sha256").update(`${salt}:${email}:${code}`).digest("hex");
  return `${salt}:${hash}`;
}

export function verifyOtpCode(email: string, code: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const expected = Buffer.from(expectedHex, "hex");
  const actual = createHash("sha256")
    .update(`${salt}:${email}:${code}`)
    .digest();
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Reject cross-site form posts (SameSite=Lax is the first line of defence). */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}
