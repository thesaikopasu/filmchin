import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";
import { cookies, headers } from "next/headers";
import { getDb } from "@/lib/db";

/**
 * Filmchin's own "I'm not a robot" protection.
 *
 * Normal visitors never see it. Sensitive or expensive actions are scored
 * from request velocity and browser/device signals; only suspicious
 * traffic gets an invisible proof-of-work check or the visible checkbox.
 * IP addresses and device IDs are stored only as keyed hashes.
 */

export type BotAction =
  | "auth_request_code"
  | "seen_write"
  | "seen_search"
  | "seen_import"
  | "pick"
  | "similar"
  | "search";

export type BotDecisionMode = "allow" | "invisible" | "checkbox" | "block";

export interface BotDecision {
  mode: BotDecisionMode;
  score: number;
  difficulty: number;
  requiredLevel: number;
  retryAfterSeconds?: number;
}

export interface DeviceSignals {
  webdriver?: boolean;
  languages?: number;
  screenWidth?: number;
  screenHeight?: number;
  touchPoints?: number;
  hardwareConcurrency?: number;
  platform?: string;
  timezone?: string;
}

export function parseDeviceSignals(value: unknown): DeviceSignals | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const signals = value as Record<string, unknown>;
  const numberInRange = (input: unknown, max: number) =>
    typeof input === "number" && Number.isFinite(input)
      ? Math.min(max, Math.max(0, Math.floor(input)))
      : undefined;
  const shortString = (input: unknown) =>
    typeof input === "string" ? input.slice(0, 80) : undefined;
  return {
    webdriver:
      typeof signals.webdriver === "boolean" ? signals.webdriver : undefined,
    languages: numberInRange(signals.languages, 50),
    screenWidth: numberInRange(signals.screenWidth, 20_000),
    screenHeight: numberInRange(signals.screenHeight, 20_000),
    touchPoints: numberInRange(signals.touchPoints, 100),
    hardwareConcurrency: numberInRange(signals.hardwareConcurrency, 256),
    platform: shortString(signals.platform),
    timezone: shortString(signals.timezone),
  };
}

const DEVICE_COOKIE = "filmchin-device";
const TRUST_COOKIE = "filmchin-bot-trust";
const CHALLENGE_TTL_MS = 3 * 60 * 1000;
const TRUST_DAYS = 30;

function protectionSecret(): string {
  return (
    process.env.BOT_PROTECTION_SECRET ||
    process.env.DATABASE_AUTH_TOKEN ||
    process.env.RESEND_API_KEY ||
    process.env.MOVIE_DB_API_KEY ||
    "filmchin-local-development-bot-protection"
  );
}

function hmac(value: string): string {
  return createHmac("sha256", protectionSecret())
    .update(`filmchin-bot:v1:${value}`)
    .digest("hex");
}

function hashIdentifier(kind: string, value: string): string {
  return hmac(`${kind}:${value}`);
}

function signPayload(payload: Record<string, unknown>): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", protectionSecret())
    .update(`filmchin-bot-token:v1:${encoded}`)
    .digest("base64url");
  return `${encoded}.${signature}`;
}

function verifySignedPayload<T>(token: string): T | null {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  const expected = createHmac("sha256", protectionSecret())
    .update(`filmchin-bot-token:v1:${encoded}`)
    .digest();
  let actual: Buffer;
  try {
    actual = Buffer.from(signature, "base64url");
  } catch {
    return null;
  }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

function firstForwardedIp(value: string | null): string | null {
  if (!value) return null;
  const ip = value.split(",")[0]?.trim();
  return ip && /^[0-9a-fA-F:.]+$/.test(ip) ? ip : null;
}

function subnetOf(ip: string): string {
  if (ip.includes(".")) {
    const parts = ip.split(".");
    return parts.length === 4 ? `${parts[0]}.${parts[1]}.${parts[2]}.0/24` : ip;
  }
  const parts = ip.toLowerCase().split(":").filter(Boolean);
  return `${parts.slice(0, 4).join(":")}::/64`;
}

interface RequestIdentity {
  ipHash: string;
  subnetHash: string;
  deviceId: string | null;
  deviceHash: string;
  userAgent: string;
  hasSession: boolean;
  trust: { level: number; issuedAt: number; expiresAt: number } | null;
  headerScore: number;
}

async function requestIdentity(action: BotAction): Promise<RequestIdentity> {
  const [headerStore, cookieStore] = await Promise.all([headers(), cookies()]);
  const ip =
    firstForwardedIp(headerStore.get("x-forwarded-for")) ||
    firstForwardedIp(headerStore.get("x-vercel-forwarded-for")) ||
    firstForwardedIp(headerStore.get("cf-connecting-ip")) ||
    firstForwardedIp(headerStore.get("x-real-ip")) ||
    "127.0.0.1";
  const userAgent = headerStore.get("user-agent") || "";
  const deviceId = cookieStore.get(DEVICE_COOKIE)?.value || null;
  const ipHash = hashIdentifier("ip", ip);
  const deviceHash = deviceId
    ? hashIdentifier("device", deviceId)
    : hashIdentifier("absent-device", `${ipHash}:${userAgent}`);

  let headerScore = 0;
  if (!deviceId) headerScore += 10;
  if (!userAgent) headerScore += 35;
  else if (
    /bot|crawler|spider|headless|curl|wget|python|go-http|axios|okhttp|scrapy|phantom|selenium|playwright|puppeteer/i.test(
      userAgent,
    )
  ) {
    headerScore += 45;
  } else if (!/Mozilla|AppleWebKit|Gecko/i.test(userAgent)) {
    headerScore += 20;
  }
  if (!headerStore.get("accept-language")) headerScore += 8;
  if (action !== "search" && !headerStore.get("sec-fetch-site")) headerScore += 8;
  if (
    action !== "search" &&
    !headerStore.get("origin") &&
    !headerStore.get("referer")
  ) {
    headerScore += 5;
  }

  const trustToken = cookieStore.get(TRUST_COOKIE)?.value;
  let trust: RequestIdentity["trust"] = null;
  if (trustToken && deviceId) {
    const payload = verifySignedPayload<{
      level: number;
      iat: number;
      exp: number;
      deviceHash: string;
    }>(trustToken);
    if (
      payload &&
      payload.exp > Date.now() &&
      payload.deviceHash === deviceHash &&
      Number.isInteger(payload.level)
    ) {
      trust = {
        level: payload.level,
        issuedAt: payload.iat,
        expiresAt: payload.exp,
      };
    }
  }

  return {
    ipHash,
    subnetHash: hashIdentifier("subnet", subnetOf(ip)),
    deviceId,
    deviceHash,
    userAgent,
    hasSession: Boolean(cookieStore.get("filmchin-session")?.value),
    trust,
    headerScore,
  };
}

function decisionForScore(score: number): BotDecision {
  if (score >= 110) {
    return {
      mode: "block",
      score,
      difficulty: 0,
      requiredLevel: 3,
      retryAfterSeconds: 15 * 60,
    };
  }
  if (score >= 90) {
    return { mode: "checkbox", score, difficulty: 19, requiredLevel: 3 };
  }
  if (score >= 60) {
    return { mode: "checkbox", score, difficulty: 18, requiredLevel: 3 };
  }
  if (score >= 35) {
    return { mode: "invisible", score, difficulty: 15, requiredLevel: 2 };
  }
  return { mode: "allow", score, difficulty: 0, requiredLevel: 0 };
}

export async function assessBotRisk(
  action: BotAction,
  options: { weight?: number; record?: boolean; setDeviceCookie?: boolean } = {},
): Promise<BotDecision> {
  try {
    const identity = await requestIdentity(action);
    const now = Date.now();
    const db = await getDb();

    if (options.setDeviceCookie && !identity.deviceId) {
      const jar = await cookies();
      jar.set(DEVICE_COOKIE, randomBytes(24).toString("base64url"), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 365 * 24 * 60 * 60,
      });
    }

    const counts = await db.execute({
      sql: `SELECT
        COALESCE(SUM(CASE WHEN ip_hash = ? AND created_at > ? THEN 1 ELSE 0 END), 0) AS ip_1m,
        COALESCE(SUM(CASE WHEN device_hash = ? AND created_at > ? THEN 1 ELSE 0 END), 0) AS device_1m,
        COALESCE(SUM(CASE WHEN subnet_hash = ? AND created_at > ? THEN 1 ELSE 0 END), 0) AS subnet_1m,
        COALESCE(SUM(CASE WHEN action = ? AND (ip_hash = ? OR device_hash = ?) AND created_at > ? THEN 1 ELSE 0 END), 0) AS action_10m
      FROM bot_events
      WHERE created_at > ? AND (ip_hash = ? OR device_hash = ? OR subnet_hash = ?)`,
      args: [
        identity.ipHash,
        now - 60_000,
        identity.deviceHash,
        now - 60_000,
        identity.subnetHash,
        now - 60_000,
        action,
        identity.ipHash,
        identity.deviceHash,
        now - 10 * 60_000,
        now - 10 * 60_000,
        identity.ipHash,
        identity.deviceHash,
        identity.subnetHash,
      ],
    });
    const row = counts.rows[0] || {};
    const ip1m = Number(row.ip_1m || 0);
    const device1m = Number(row.device_1m || 0);
    const subnet1m = Number(row.subnet_1m || 0);
    const action10m = Number(row.action_10m || 0);

    let score = identity.headerScore + Math.min(40, Math.max(0, options.weight || 0));
    if (identity.hasSession) score -= 10;

    const velocity = Math.max(ip1m, device1m);
    if (velocity > 120) score += 85;
    else if (velocity > 60) score += 55;
    else if (velocity > 25) score += 30;
    else if (velocity > 10) score += 15;

    // Shared Iranian NAT/VPN addresses are common, so a busy subnet is
    // only a weak signal and never blocks anyone by itself.
    if (subnet1m > 300) score += 35;
    else if (subnet1m > 100) score += 15;

    if (action === "auth_request_code") {
      if (action10m > 5) score += 50;
      else if (action10m > 2) score += 25;
    } else if (action === "seen_import") {
      if (action10m > 2) score += 35;
    } else if (action === "seen_write") {
      if (action10m > 20) score += 35;
    } else if (action === "search" || action === "seen_search") {
      if (action10m > 100) score += 45;
      else if (action10m > 50) score += 25;
    }

    const forced =
      process.env.NODE_ENV !== "production"
        ? process.env.BOT_PROTECTION_FORCE_MODE
        : undefined;
    let decision =
      forced === "invisible" || forced === "checkbox" || forced === "block"
        ? decisionForScore(forced === "block" ? 120 : forced === "checkbox" ? 70 : 40)
        : decisionForScore(score);

    if (decision.mode !== "block" && identity.trust) {
      const trustAgeLimit =
        action === "auth_request_code" ? 7 * 24 * 60 * 60 * 1000 : Infinity;
      if (
        identity.trust.level >= decision.requiredLevel &&
        now - identity.trust.issuedAt <= trustAgeLimit
      ) {
        decision = { ...decision, mode: "allow" };
      }
    }

    if (options.record !== false) {
      await db.execute({
        sql: `INSERT INTO bot_events
          (created_at, action, ip_hash, subnet_hash, device_hash, score, outcome)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [
          now,
          action,
          identity.ipHash,
          identity.subnetHash,
          identity.deviceHash,
          Math.round(score),
          decision.mode,
        ],
      });
      if (Math.random() < 0.01) {
        await db.batch(
          [
            {
              sql: "DELETE FROM bot_events WHERE created_at < ?",
              args: [now - 7 * 24 * 60 * 60 * 1000],
            },
            {
              sql: "DELETE FROM bot_challenges WHERE expires_at < ?",
              args: [now - 24 * 60 * 60 * 1000],
            },
          ],
          "write",
        );
      }
    }

    return decision;
  } catch (error) {
    // Bot protection must not take the whole site down with it. The
    // existing per-email and account limits still apply if this fails.
    console.error("filmchin: bot risk assessment failed", error);
    return { mode: "allow", score: 0, difficulty: 0, requiredLevel: 0 };
  }
}

export function botChallengePayload(action: BotAction, decision: BotDecision) {
  return {
    action,
    mode: decision.mode,
    difficulty: decision.difficulty,
    retryAfterSeconds: decision.retryAfterSeconds,
  };
}

function toPersianDigits(value: number): string {
  return String(value).replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

function deviceSignalDifficulty(signals?: DeviceSignals): number {
  let extra = 0;
  if (signals?.webdriver) extra += 1;
  if (signals && signals.languages === 0) extra += 1;
  if (signals && (!signals.screenWidth || !signals.screenHeight)) extra += 1;
  return Math.min(2, extra);
}

export async function issueBotChallenge(
  action: BotAction,
  signals?: DeviceSignals,
) {
  const decision = await assessBotRisk(action, {
    record: false,
    setDeviceCookie: true,
  });
  if (decision.mode === "allow") return { required: false as const };
  if (decision.mode === "block") {
    return {
      required: true as const,
      blocked: true as const,
      retryAfterSeconds: decision.retryAfterSeconds,
    };
  }

  const identity = await requestIdentity(action);
  const now = Date.now();
  const id = randomBytes(24).toString("base64url");
  const difficulty = Math.min(
    20,
    decision.difficulty + deviceSignalDifficulty(signals),
  );
  const first = randomInt(2, 10);
  const second = randomInt(2, 10);
  const subtract = Math.random() < 0.5;
  const answer = subtract ? first - second : first + second;
  const question = `حاصل ${toPersianDigits(first)} ${subtract ? "−" : "+"} ${toPersianDigits(second)} چنده؟`;
  const expiresAt = now + CHALLENGE_TTL_MS;

  const db = await getDb();
  await db.execute({
    sql: `INSERT INTO bot_challenges
      (id_hash, action, difficulty, ip_hash, device_hash,
       fallback_answer_hash, created_at, expires_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      createHash("sha256").update(id).digest("hex"),
      action,
      difficulty,
      identity.ipHash,
      identity.deviceHash,
      hmac(`fallback:${id}:${answer}`),
      now,
      expiresAt,
    ],
  });

  return {
    required: true as const,
    blocked: false as const,
    token: signPayload({
      id,
      action,
      mode: decision.mode,
      difficulty,
      exp: expiresAt,
    }),
    mode: decision.mode,
    difficulty,
    expiresAt,
    fallbackQuestion: question,
  };
}

function leadingZeroBits(buffer: Buffer): number {
  let bits = 0;
  for (const byte of buffer) {
    if (byte === 0) {
      bits += 8;
      continue;
    }
    bits += Math.clz32(byte) - 24;
    break;
  }
  return bits;
}

export async function verifyBotChallenge(input: {
  token: string;
  solution?: string;
  fallbackAnswer?: string;
  signals?: DeviceSignals;
}): Promise<{ ok: boolean; error?: string }> {
  const payload = verifySignedPayload<{
    id: string;
    action: BotAction;
    mode: "invisible" | "checkbox";
    difficulty: number;
    exp: number;
  }>(input.token);
  if (!payload || payload.exp < Date.now()) {
    return { ok: false, error: "این بررسی منقضی شده؛ دوباره تلاش کن." };
  }

  const identity = await requestIdentity(payload.action);
  const db = await getDb();
  const idHash = createHash("sha256").update(payload.id).digest("hex");
  const result = await db.execute({
    sql: `SELECT action, difficulty, ip_hash, device_hash,
                 fallback_answer_hash, expires_at, used_at
          FROM bot_challenges WHERE id_hash = ?`,
    args: [idHash],
  });
  const row = result.rows[0];
  if (!row || row.used_at || Number(row.expires_at) < Date.now()) {
    return { ok: false, error: "این بررسی معتبر نیست؛ دوباره تلاش کن." };
  }
  if (
    String(row.ip_hash) !== identity.ipHash &&
    String(row.device_hash) !== identity.deviceHash
  ) {
    return { ok: false, error: "دستگاه یا شبکه عوض شده؛ دوباره تلاش کن." };
  }

  let usedFallback = false;
  if (input.solution) {
    const digest = createHash("sha256")
      .update(`${input.token}:${input.solution}`)
      .digest();
    if (leadingZeroBits(digest) < Number(row.difficulty)) {
      return { ok: false, error: "بررسی کامل نشد؛ دوباره تلاش کن." };
    }
  } else if (input.fallbackAnswer !== undefined) {
    if (input.signals?.webdriver) {
      return { ok: false, error: "برای این دستگاه باید تیک بررسی رو بزنی." };
    }
    const normalized = input.fallbackAnswer
      .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
      .trim();
    const expected = Buffer.from(String(row.fallback_answer_hash), "hex");
    const actual = Buffer.from(hmac(`fallback:${payload.id}:${normalized}`), "hex");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      return { ok: false, error: "جواب درست نیست؛ دوباره تلاش کن." };
    }
    usedFallback = true;
  } else {
    return { ok: false, error: "بررسی کامل نشد؛ دوباره تلاش کن." };
  }

  const marked = await db.execute({
    sql: "UPDATE bot_challenges SET used_at = ? WHERE id_hash = ? AND used_at IS NULL",
    args: [Date.now(), idHash],
  });
  if (!marked.rowsAffected) {
    return { ok: false, error: "این بررسی قبلاً استفاده شده؛ دوباره تلاش کن." };
  }

  const jar = await cookies();
  let deviceId = identity.deviceId;
  if (!deviceId) {
    deviceId = randomBytes(24).toString("base64url");
    jar.set(DEVICE_COOKIE, deviceId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 365 * 24 * 60 * 60,
    });
  }
  const now = Date.now();
  const level = usedFallback ? 1 : payload.mode === "checkbox" ? 3 : 2;
  const trustDays = usedFallback ? 1 : TRUST_DAYS;
  jar.set(
    TRUST_COOKIE,
    signPayload({
      level,
      iat: now,
      exp: now + trustDays * 24 * 60 * 60 * 1000,
      deviceHash: hashIdentifier("device", deviceId),
    }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: trustDays * 24 * 60 * 60,
    },
  );
  return { ok: true };
}
