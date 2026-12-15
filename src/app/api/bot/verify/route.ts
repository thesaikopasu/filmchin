import { NextResponse } from "next/server";
import { sameOrigin } from "@/lib/auth";
import { verifyBotChallenge, type DeviceSignals } from "@/lib/bot-protection";

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (typeof body?.token !== "string") {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });
  }
  const result = await verifyBotChallenge({
    token: body.token,
    solution: typeof body.solution === "string" ? body.solution : undefined,
    fallbackAnswer:
      typeof body.fallbackAnswer === "string" ? body.fallbackAnswer : undefined,
    signals: body.signals as DeviceSignals | undefined,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
