import { NextResponse } from "next/server";
import { currentUser, sameOrigin } from "@/lib/auth";
import {
  assessBotRisk,
  botChallengePayload,
} from "@/lib/bot-protection";
import { databaseConfigured, getDb } from "@/lib/db";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

interface SeenInput {
  id: number;
  title: string;
  posterPath: string | null;
  year: string;
  addedAt: number;
}

function parseItem(value: unknown): SeenInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const item = value as Record<string, unknown>;
  const id = Number(item.id);
  if (!Number.isSafeInteger(id) || id <= 0 || id > 100_000_000) return null;

  const title = typeof item.title === "string" ? item.title.trim() : "";
  if (!title || title.length > 300) return null;

  const posterPath =
    item.posterPath === null || item.posterPath === undefined
      ? null
      : typeof item.posterPath === "string"
        ? item.posterPath.trim()
        : undefined;
  if (
    posterPath === undefined ||
    (posterPath !== null &&
      (posterPath.length > 300 ||
        !/^\/[A-Za-z0-9_./-]+$/.test(posterPath) ||
        posterPath.includes("..")))
  ) {
    return null;
  }

  const year = typeof item.year === "string" ? item.year.trim() : "";
  if (year && !/^(18|19|20|21)\d{2}$/.test(year)) return null;

  const now = Date.now();
  const addedAt =
    typeof item.addedAt === "number" && Number.isFinite(item.addedAt)
      ? Math.floor(item.addedAt)
      : now;
  if (addedAt < 946_684_800_000 || addedAt > now + 86_400_000) return null;

  return { id, title, posterPath, year, addedAt };
}

async function listSeen(userId: number) {
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT movie_id, title, poster_path, year, added_at
          FROM seen_movies WHERE user_id = ? ORDER BY added_at`,
    args: [userId],
  });
  return result.rows.map((row) => ({
    id: Number(row.movie_id),
    title: String(row.title),
    posterPath: row.poster_path ? String(row.poster_path) : null,
    year: String(row.year),
    addedAt: Number(row.added_at),
  }));
}

export async function GET(request: Request) {
  const rateLimit = await checkRateLimit(request, "seen_read", 120);
  if (!rateLimit.allowed) return rateLimitExceededResponse(rateLimit);
  if (!databaseConfigured()) return NextResponse.json({ items: null });
  const user = await currentUser();
  if (!user) return NextResponse.json({ items: null });
  return NextResponse.json({ items: await listSeen(user.id) });
}

/** Merge films into the account (used for add, text import and first sync). */
export async function POST(request: Request) {
  const rateLimit = await checkRateLimit(request, "seen_write");
  if (!rateLimit.allowed) return rateLimitExceededResponse(rateLimit);
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 403 });
  }
  if (!databaseConfigured()) {
    return NextResponse.json({ error: "حساب کاربری فعال نیست." }, { status: 503 });
  }
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: "اول وارد شو." }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || !Array.isArray(body.items)) {
    return NextResponse.json({ error: "داده‌ی نامعتبر است." }, { status: 400 });
  }
  if (body.items.length > 2000) {
    return NextResponse.json(
      { error: "حداکثر ۲۰۰۰ فیلم در هر درخواست قابل ثبت است." },
      { status: 400 },
    );
  }
  const items: SeenInput[] = (body.items as unknown[])
    .map(parseItem)
    .filter((item): item is SeenInput => item !== null);
  if (items.length !== body.items.length) {
    return NextResponse.json({ error: "داده‌ی نامعتبر است." }, { status: 400 });
  }
  if (items.length > 0) {
    const botDecision = await assessBotRisk("seen_write", {
      setDeviceCookie: true,
      weight: items.length > 500 ? 25 : items.length > 100 ? 15 : items.length > 20 ? 5 : 0,
    });
    if (botDecision.mode === "block") {
      return NextResponse.json(
        {
          error: "به‌خاطر درخواست‌های غیرعادی، ثبت دیده‌ها موقتاً محدود شده است.",
          retryAfterSeconds: botDecision.retryAfterSeconds,
        },
        { status: 429 },
      );
    }
    if (botDecision.mode !== "allow") {
      return NextResponse.json(
        {
          error: "برای ادامه، بررسی امنیتی رو کامل کن.",
          botChallenge: botChallengePayload("seen_write", botDecision),
        },
        { status: 428 },
      );
    }
  }
  const db = await getDb();
  if (items.length > 0) {
    await db.batch(
      items.map((item) => ({
        sql: `INSERT INTO seen_movies (user_id, movie_id, title, poster_path, year, added_at)
              VALUES (?, ?, ?, ?, ?, ?)
              ON CONFLICT(user_id, movie_id) DO NOTHING`,
        args: [user.id, item.id, item.title, item.posterPath, item.year, item.addedAt],
      })),
      "write",
    );
  }
  return NextResponse.json({ items: await listSeen(user.id) });
}

export async function DELETE(request: Request) {
  const rateLimit = await checkRateLimit(request, "seen_delete");
  if (!rateLimit.allowed) return rateLimitExceededResponse(rateLimit);
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 403 });
  }
  if (!databaseConfigured()) {
    return NextResponse.json({ error: "حساب کاربری فعال نیست." }, { status: 503 });
  }
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: "اول وارد شو." }, { status: 401 });
  }
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "فیلم نامعتبر است." }, { status: 400 });
  }
  const botDecision = await assessBotRisk("seen_write", {
    setDeviceCookie: true,
  });
  if (botDecision.mode !== "allow") {
    return NextResponse.json(
      {
        error:
          botDecision.mode === "block"
            ? "به‌خاطر درخواست‌های غیرعادی، ثبت دیده‌ها موقتاً محدود شده است."
            : "برای ادامه، بررسی امنیتی رو کامل کن.",
        botChallenge:
          botDecision.mode === "block"
            ? undefined
            : botChallengePayload("seen_write", botDecision),
        retryAfterSeconds: botDecision.retryAfterSeconds,
      },
      { status: botDecision.mode === "block" ? 429 : 428 },
    );
  }
  const db = await getDb();
  await db.execute({
    sql: "DELETE FROM seen_movies WHERE user_id = ? AND movie_id = ?",
    args: [user.id, id],
  });
  return NextResponse.json({ ok: true });
}
