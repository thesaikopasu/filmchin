import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

/**
 * Free fixed-window API rate limiting using the existing Turso database.
 * No external service is needed, and the counter is shared across Vercel
 * function instances. IP addresses are stored only as keyed hashes.
 *
 * Default: 30 requests/minute per IP and route. Change it with
 * API_RATE_LIMIT_PER_MINUTE in Vercel, or pass a route-specific limit.
 */

const WINDOW_MS = 60_000;

function configuredLimit(routeLimit?: number): number {
  const fromEnv = Number(process.env.API_RATE_LIMIT_PER_MINUTE);
  const limit = routeLimit ?? (Number.isFinite(fromEnv) ? fromEnv : 30);
  return Math.min(10_000, Math.max(1, Math.floor(limit || 30)));
}

function clientIp(request: Request): string {
  const forwarded =
    request.headers.get("x-forwarded-for") ||
    request.headers.get("x-vercel-forwarded-for") ||
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip") ||
    "127.0.0.1";
  const ip = forwarded.split(",")[0]?.trim();
  return ip && /^[0-9a-fA-F:.]+$/.test(ip) ? ip : "127.0.0.1";
}

function bucketKey(request: Request, route: string, windowStart: number): string {
  const secret =
    process.env.BOT_PROTECTION_SECRET ||
    process.env.DATABASE_AUTH_TOKEN ||
    process.env.RESEND_API_KEY ||
    process.env.MOVIE_DB_API_KEY ||
    "filmchin-local-development-rate-limit";
  return createHmac("sha256", secret)
    .update(`filmchin-rate-limit:v1:${route}:${clientIp(request)}:${windowStart}`)
    .digest("hex");
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

export async function checkRateLimit(
  request: Request,
  route: string,
  routeLimit?: number,
): Promise<RateLimitResult> {
  const limit = configuredLimit(routeLimit);
  const now = Date.now();
  const windowStart = Math.floor(now / WINDOW_MS) * WINDOW_MS;
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((windowStart + WINDOW_MS - now) / 1000),
  );

  try {
    const db = await getDb();
    const result = await db.execute({
      sql: `INSERT INTO api_rate_limits
              (bucket_key, window_start, request_count, expires_at)
            VALUES (?, ?, 1, ?)
            ON CONFLICT(bucket_key) DO UPDATE SET
              request_count = request_count + 1
            RETURNING request_count`,
      args: [
        bucketKey(request, route, windowStart),
        windowStart,
        windowStart + WINDOW_MS,
      ],
    });
    const count = Number(result.rows[0]?.request_count || 1);

    if (Math.random() < 0.01) {
      await db.execute({
        sql: "DELETE FROM api_rate_limits WHERE expires_at < ?",
        args: [now - WINDOW_MS],
      });
    }

    return {
      allowed: count <= limit,
      limit,
      remaining: Math.max(0, limit - count),
      retryAfterSeconds,
    };
  } catch (error) {
    // Do not take the API down if the limiter database is unavailable.
    // Bot protection and the existing account/email limits still apply.
    console.error("filmchin: rate limit check failed", error);
    return { allowed: true, limit, remaining: limit, retryAfterSeconds };
  }
}

export function rateLimitExceededResponse(result: RateLimitResult) {
  return NextResponse.json(
    {
      error: "تعداد درخواست‌ها زیاد شده؛ کمی صبر کن و دوباره تلاش کن.",
      retryAfterSeconds: result.retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": String(result.remaining),
      },
    },
  );
}
