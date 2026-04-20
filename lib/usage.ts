import { sql, eq, and } from "drizzle-orm";
import { getDb } from "@/db";
import { usageMonthly } from "@/db/schema";
import { currentYearMonthKST } from "@/lib/kst";

const BASIC_LIMIT = 10;

export async function checkGenerationAllowed(
  userId: string,
  plan: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (plan === "standard") return { ok: true };
  const db = getDb();
  const ym = currentYearMonthKST();
  const row = await db
    .select()
    .from(usageMonthly)
    .where(and(eq(usageMonthly.userId, userId), eq(usageMonthly.yearMonth, ym)))
    .limit(1);
  const count = row[0]?.generationsCount ?? 0;
  if (count >= BASIC_LIMIT) {
    return {
      ok: false,
      message:
        "베이직 플랜은 월 10건까지 글을 만들 수 있습니다. 더 쓰시려면 스탠다드(무제한)로 올려 주세요.",
    };
  }
  return { ok: true };
}

export async function incrementGenerationCount(userId: string) {
  const db = getDb();
  const ym = currentYearMonthKST();
  await db
    .insert(usageMonthly)
    .values({ userId, yearMonth: ym, generationsCount: 1 })
    .onConflictDoUpdate({
      target: [usageMonthly.userId, usageMonthly.yearMonth],
      set: { generationsCount: sql`${usageMonthly.generationsCount} + 1` },
    });
}
