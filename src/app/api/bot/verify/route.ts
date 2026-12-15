import { NextResponse } from "next/server";
import { sameOrigin } from "@/lib/auth";
import {
  parseDeviceSignals,
  verifyBotChallenge,
} from "@/lib/bot-protection";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

export async function POST(request: Request) {
  const rateLimit = await checkRateLimit(request, "bot_verify");
  if (!rateLimit.allowed) return rateLimitExceededResponse(rateLimit);
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (
    !body ||
    typeof body !== "object" ||
    typeof body.token !== "string" ||
    body.token.length > 1000 ||
    (body.solution !== undefined &&
      (typeof body.solution !== "string" ||
        !/^\d{1,20}$/.test(body.solution))) ||
    (body.fallbackAnswer !== undefined &&
      (typeof body.fallbackAnswer !== "string" ||
        body.fallbackAnswer.length > 10))
  ) {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });
  }
  const result = await verifyBotChallenge({
    token: body.token,
    solution: body.solution,
    fallbackAnswer: body.fallbackAnswer,
    signals: parseDeviceSignals(body.signals),
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
