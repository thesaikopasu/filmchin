import { NextResponse } from "next/server";
import {
  generateOtpCode,
  hashOtpCode,
  normalizeEmail,
  OTP_MAX_PER_HOUR,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  sameOrigin,
} from "@/lib/auth";
import {
  assessBotRisk,
  botChallengePayload,
} from "@/lib/bot-protection";
import { databaseConfigured, getDb } from "@/lib/db";
import { emailConfigured, sendLoginCode } from "@/lib/email";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

export async function POST(request: Request) {
  const rateLimit = await checkRateLimit(request, "auth_request_code");
  if (!rateLimit.allowed) return rateLimitExceededResponse(rateLimit);
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 403 });
  }
  if (!databaseConfigured() || !emailConfigured()) {
    return NextResponse.json(
      { error: "ورود با کد ایمیلی هنوز روی سرور فعال نشده است." },
      { status: 503 },
    );
  }
  const body = await request.json().catch(() => null);
  const email = normalizeEmail(body?.email);
  if (!email) {
    return NextResponse.json({ error: "ایمیل معتبر وارد کن." }, { status: 400 });
  }

  const botDecision = await assessBotRisk("auth_request_code", {
    setDeviceCookie: true,
  });
  if (botDecision.mode === "block") {
    return NextResponse.json(
      {
        error: "به‌خاطر درخواست‌های غیرعادی، ارسال کد موقتاً محدود شده است.",
        retryAfterSeconds: botDecision.retryAfterSeconds,
      },
      { status: 429 },
    );
  }
  if (botDecision.mode !== "allow") {
    return NextResponse.json(
      {
        error: "برای ادامه، بررسی امنیتی رو کامل کن.",
        botChallenge: botChallengePayload("auth_request_code", botDecision),
      },
      { status: 428 },
    );
  }

  const now = Date.now();
  const db = await getDb();
  const recent = await db.execute({
    sql: `SELECT created_at FROM otp_codes
          WHERE email = ? AND created_at > ?
          ORDER BY created_at DESC`,
    args: [email, now - 60 * 60 * 1000],
  });
  const lastCreated = recent.rows[0] ? Number(recent.rows[0].created_at) : 0;
  const cooldownLeft = lastCreated + OTP_RESEND_COOLDOWN_MS - now;
  if (cooldownLeft > 0) {
    return NextResponse.json(
      {
        error: "کد تازه فرستاده شده؛ کمی صبر کن و بعد دوباره درخواست بده.",
        retryAfterSeconds: Math.ceil(cooldownLeft / 1000),
      },
      { status: 429 },
    );
  }
  if (recent.rows.length >= OTP_MAX_PER_HOUR) {
    return NextResponse.json(
      { error: "در یک ساعت گذشته کدهای زیادی درخواست شده؛ بعداً دوباره امتحان کن." },
      { status: 429 },
    );
  }

  const code = generateOtpCode();
  // Only the newest code stays valid.
  await db.batch(
    [
      {
        sql: "UPDATE otp_codes SET used_at = ? WHERE email = ? AND used_at IS NULL",
        args: [now, email],
      },
      {
        sql: `INSERT INTO otp_codes (email, code_hash, expires_at, attempts, created_at)
              VALUES (?, ?, ?, 0, ?)`,
        args: [email, hashOtpCode(email, code), now + OTP_TTL_MS, now],
      },
    ],
    "write",
  );

  try {
    await sendLoginCode(email, code);
  } catch (err) {
    // Do not leave a live code behind for an email that never went out,
    // and do not lock the user into the resend cooldown for our failure.
    await db.execute({
      sql: "DELETE FROM otp_codes WHERE email = ? AND created_at = ?",
      args: [email, now],
    });
    console.error("filmchin: sending login code failed", err);
    return NextResponse.json(
      { error: "ارسال کد ناموفق بود؛ کمی بعد دوباره امتحان کن." },
      { status: 502 },
    );
  }

  return NextResponse.json({
    ok: true,
    retryAfterSeconds: Math.ceil(OTP_RESEND_COOLDOWN_MS / 1000),
  });
}
