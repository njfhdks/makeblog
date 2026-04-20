import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";

/**
 * 토스페이먼츠 웹훅 스텁. 프로덕션은 Vercel 배포 후 공식 문서 기준으로 서명 검증·이벤트 처리를 붙이면 됩니다.
 */
const bodySchema = z.object({
  userId: z.string().uuid(),
  plan: z.enum(["basic", "standard"]),
});

export async function POST(req: Request) {
  const expected = process.env.TOSS_PAYMENTS_WEBHOOK_SECRET;
  if (expected) {
    const header = req.headers.get("x-toss-webhook-secret");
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
