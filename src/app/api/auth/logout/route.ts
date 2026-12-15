import { NextResponse } from "next/server";
import { endSession, sameOrigin } from "@/lib/auth";
import { databaseConfigured } from "@/lib/db";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

export async function POST(request: Request) {
  const rateLimit = await checkRateLimit(request, "auth_logout");
  if (!rateLimit.allowed) return rateLimitExceededResponse(rateLimit);
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 403 });
  }
  if (databaseConfigured()) await endSession();
  return NextResponse.json({ ok: true });
}
