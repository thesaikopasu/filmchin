import { NextResponse } from "next/server";
import { sameOrigin } from "@/lib/auth";
import {
  issueBotChallenge,
  parseDeviceSignals,
  type BotAction,
} from "@/lib/bot-protection";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

const ACTIONS = new Set<BotAction>([
  "auth_request_code",
  "seen_write",
  "seen_search",
  "seen_import",
  "pick",
  "similar",
  "search",
]);

export async function POST(request: Request) {
  const rateLimit = await checkRateLimit(request, "bot_challenge");
  if (!rateLimit.allowed) return rateLimitExceededResponse(rateLimit);
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const action = body?.action as BotAction;
  if (!ACTIONS.has(action)) {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });
  }
  const challenge = await issueBotChallenge(
    action,
    parseDeviceSignals(body?.signals),
  );
  return NextResponse.json(challenge, {
    status: challenge.required && challenge.blocked ? 429 : 200,
  });
}
