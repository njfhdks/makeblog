import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  region: z.string().min(1).max(200),
  businessType: z.string().min(1).max(200),
});

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "입력 값을 확인해 주세요." }, { status: 400 });
  }
  const { email, password, region, businessType } = parsed.data;
  const db = getDb();
  const dup = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (dup.length) {
    return NextResponse.json({ error: "이미 가입된 이메일입니다." }, { status: 409 });
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const [row] = await db
    .insert(users)
    .values({ email, passwordHash, region, businessType })
    .returning({ id: users.id });
  return NextResponse.json({ ok: true, userId: row.id });
}
