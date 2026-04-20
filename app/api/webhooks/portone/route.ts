import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";

/** 포트원 웹훅 자리. 실제 서명 검증·이벤트 타입은 연동 시 공식 문서에 맞게 확장하세요. */
const bodySchema = z.object({
  userId: z.string().uuid(),
  plan: z.enum(["basic", "standard"]),
  secret: z.string().optional(),
});

export async function POST(req: Request) {
  const expected = process.env.PORTONE_WEBHOOK_SECRET;
  if (expected) {
    const header = req.headers.get("x-webhook-secret");
    if (header !== expected) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  const db = getDb();
  await db.update(users).set({ plan: parsed.data.plan }).where(eq(users.id, parsed.data.userId));

  return NextResponse.json({ ok: true });
}
