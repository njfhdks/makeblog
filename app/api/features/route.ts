import { NextResponse } from "next/server";

export async function GET() {
  const googleAuth = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
  return NextResponse.json({ googleAuth });
}
