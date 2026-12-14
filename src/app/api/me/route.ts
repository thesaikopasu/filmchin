import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { databaseConfigured } from "@/lib/db";

export async function GET() {
  if (!databaseConfigured()) return NextResponse.json({ user: null });
  const user = await currentUser();
  return NextResponse.json({ user: user ? { email: user.email } : null });
}
