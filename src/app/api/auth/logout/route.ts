import { NextResponse } from "next/server";
import { endSession, sameOrigin } from "@/lib/auth";
import { databaseConfigured } from "@/lib/db";

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 403 });
  }
  if (databaseConfigured()) await endSession();
  return NextResponse.json({ ok: true });
}
