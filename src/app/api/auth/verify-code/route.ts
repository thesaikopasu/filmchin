import { NextResponse } from "next/server";
import {
  normalizeCode,
  normalizeEmail,
  OTP_MAX_ATTEMPTS,
  sameOrigin,
  startSession,
  verifyOtpCode,
} from "@/lib/auth";
import { databaseConfigured, getDb } from "@/lib/db";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

export async function POST(request: Request) {
  const rateLimit = await checkRateLimit(request, "auth_verify_code");
  if (!rateLimit.allowed) return rateLimitExceededResponse(rateLimit);
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 403 });
  }
  if (!databaseConfigured()) {
    return NextResponse.json(
      { error: "ورود هنوز روی سرور فعال نشده است." },
      { status: 503 },
    );
  }
  const body = await request.json().catch(() => null);
  const email = normalizeEmail(body?.email);
  const code = normalizeCode(body?.code);
  if (!email) {
    return NextResponse.json({ error: "ایمیل معتبر وارد کن." }, { status: 400 });
  }
  if (!code) {
    return NextResponse.json({ error: "کد شش‌رقمی را وارد کن." }, { status: 400 });
  }

  const now = Date.now();
  const db = await getDb();
  const result = await db.execute({
    sql: `SELECT id, code_hash, expires_at, attempts FROM otp_codes
          WHERE email = ? AND used_at IS NULL
          ORDER BY created_at DESC LIMIT 1`,
    args: [email],
  });
  const row = result.rows[0];
  if (!row) {
    return NextResponse.json(
      { error: "کد فعالی برای این ایمیل نیست؛ یک کد تازه درخواست بده." },
      { status: 401 },
    );
  }
  const codeId = Number(row.id);
  if (Number(row.expires_at) < now) {
    await db.execute({
      sql: "UPDATE otp_codes SET used_at = ? WHERE id = ?",
      args: [now, codeId],
    });
    return NextResponse.json(
      { error: "این کد منقضی شده؛ یک کد تازه درخواست بده." },
      { status: 401 },
    );
  }
  if (Number(row.attempts) >= OTP_MAX_ATTEMPTS) {
    return NextResponse.json(
      { error: "تلاش‌ها برای این کد تمام شده؛ یک کد تازه درخواست بده." },
      { status: 429 },
    );
  }
  if (!verifyOtpCode(email, code, String(row.code_hash))) {
    await db.execute({
      sql: "UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?",
      args: [codeId],
    });
    const left = OTP_MAX_ATTEMPTS - Number(row.attempts) - 1;
    return NextResponse.json(
      {
        error:
          left > 0
            ? `کد درست نیست. ${left} تلاش دیگر داری.`
            : "کد درست نیست و تلاش‌ها تمام شد؛ یک کد تازه درخواست بده.",
      },
      { status: 401 },
    );
  }

  // Single-use: claim the code before creating the session.
  const claimed = await db.execute({
    sql: "UPDATE otp_codes SET used_at = ? WHERE id = ? AND used_at IS NULL",
    args: [now, codeId],
  });
  if (claimed.rowsAffected === 0) {
    return NextResponse.json(
      { error: "این کد قبلاً استفاده شده؛ یک کد تازه درخواست بده." },
      { status: 401 },
    );
  }

  // First successful verification creates the account automatically.
  await db.execute({
    sql: "INSERT INTO users (email, created_at) VALUES (?, ?) ON CONFLICT(email) DO NOTHING",
    args: [email, now],
  });
  const user = await db.execute({
    sql: "SELECT id FROM users WHERE email = ?",
    args: [email],
  });
  await startSession(Number(user.rows[0].id));
  return NextResponse.json({ email });
}
