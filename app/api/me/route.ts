import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { getDb } from "@/db";
import { users } from "@/db/schema";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }
  const db = getDb();
  const row = await db
    .select({
      email: users.email,
      name: users.name,
      image: users.image,
      region: users.region,
      businessType: users.businessType,
      plan: users.plan,
    })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);
  const u = row[0];
  if (!u) return NextResponse.json({ error: "사용자를 찾을 수 없습니다." }, { status: 404 });
  return NextResponse.json(u);
}

const patchSchema = z.object({
  region: z.string().min(1).max(200).optional(),
  businessType: z.string().min(1).max(200).optional(),
});

export async function PATCH(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "입력 값을 확인해 주세요." }, { status: 400 });
  }
  const patch = parsed.data;
  if (!patch.region && !patch.businessType) {
    return NextResponse.json({ error: "수정할 항목이 없습니다." }, { status: 400 });
  }
  const db = getDb();
  await db
    .update(users)
    .set({
      ...(patch.region !== undefined ? { region: patch.region } : {}),
      ...(patch.businessType !== undefined ? { businessType: patch.businessType } : {}),
    })
    .where(eq(users.id, session.user.id));
  return NextResponse.json({ ok: true });
}
