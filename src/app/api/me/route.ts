import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { databaseConfigured } from "@/lib/db";
import {
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

export async function GET(request: Request) {
  // Read-only and called by the header, so it gets a higher ceiling than
  // sensitive write endpoints.
  const rateLimit = await checkRateLimit(request, "me", 120);
  if (!rateLimit.allowed) return rateLimitExceededResponse(rateLimit);
  if (!databaseConfigured()) return NextResponse.json({ user: null });
  const user = await currentUser();
  return NextResponse.json({ user: user ? { email: user.email } : null });
}
