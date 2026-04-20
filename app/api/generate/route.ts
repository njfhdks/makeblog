import { and, desc, eq, gte } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { getDb } from "@/db";
import { posts, users } from "@/db/schema";
import { suggestUnusedKeywords } from "@/lib/keywords";
import { getKstContext } from "@/lib/kst";
import { embedText, generateBlogJson } from "@/lib/openai";
import { cosineSimilarity } from "@/lib/similarity";
import { themeBySlug } from "@/lib/themes";
import { findLowQualityRanges } from "@/lib/naver-low-quality-terms";
import { checkGenerationAllowed, incrementGenerationCount } from "@/lib/usage";

const SIMILARITY_THRESHOLD = 0.82;

const bodySchema = z
  .object({
    themeSlug: z.string().optional().nullable(),
    freeText: z.string().optional().nullable(),
  })
  .refine(
    (v) => Boolean(v.themeSlug?.trim()) || Boolean(v.freeText?.trim()),
    {
      message: "테마 또는 자유 입력 중 하나는 필요합니다.",
    }
  );

export async function POST(req: Request) {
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
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "테마 또는 자유 입력을 확인해 주세요." }, { status: 400 });
  }

  const themeSlug = parsed.data.themeSlug?.trim() || undefined;
  const freeText = parsed.data.freeText?.trim() || undefined;

  const db = getDb();
  const [userRow] = await db.select().from(users).where(eq(users.id, session.user.id)).limit(1);
  if (!userRow) {
    return NextResponse.json({ error: "사용자를 찾을 수 없습니다." }, { status: 404 });
  }

  const { region, businessType, plan } = userRow;
  if (!region.trim() || !businessType.trim()) {
    return NextResponse.json(
      { error: "가입 시 입력한 지역·업종이 필요합니다. 프로필에서 먼저 채워 주세요." },
      { status: 400 }
    );
  }

  const quota = await checkGenerationAllowed(session.user.id, plan);
  if (!quota.ok) {
    return NextResponse.json({ error: quota.message }, { status: 402 });
  }

  const theme = themeBySlug(themeSlug);
  const themeLine = theme
    ? `테마: ${theme.label} (${theme.promptHint})`
    : themeSlug
      ? `테마 키: ${themeSlug}`
      : "";

  const freeLine = freeText ? `사장님 요청 한 줄: ${freeText}` : "";
  const userLine = [themeLine, freeLine].filter(Boolean).join("\n");

  const embeddingSource = `${region} ${businessType}\n${userLine}`;
  let inputEmbedding: number[];
  try {
    inputEmbedding = await embedText(embeddingSource);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "임베딩 처리에 실패했습니다." }, { status: 500 });
  }

  const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
  const recent = await db
    .select()
    .from(posts)
    .where(and(eq(posts.userId, session.user.id), gte(posts.createdAt, sixtyDaysAgo)))
    .orderBy(desc(posts.createdAt));

  const notices: string[] = [];
  let extraAngle: string | undefined;

  if (themeSlug) {
    const sameTheme = recent.find((p) => p.themeSlug === themeSlug);
    if (sameTheme) {
      notices.push(
        `이 테마(${theme?.label ?? themeSlug}) 글은 최근 60일 안에 한 번 다뤘어요. 이번엔 다른 포인트로 풀어드릴게요.`
      );
      extraAngle =
        "이전 글과 겹치지 않게 메뉴 설명 비중을 줄이고, 손님 상황·매장 에피소드·방문 타이밍 같은 관점으로 바꿔 써 주세요.";
    }
  }

  let bestSim = 0;
  let bestPost: (typeof recent)[number] | null = null;
  for (const p of recent) {
    if (!p.inputEmbedding?.length) continue;
    const sim = cosineSimilarity(inputEmbedding, p.inputEmbedding as number[]);
    if (sim > bestSim) {
      bestSim = sim;
      bestPost = p;
    }
  }

  if (bestPost && bestSim >= SIMILARITY_THRESHOLD) {
    const days = Math.floor(
      (Date.now() - new Date(bestPost.createdAt).getTime()) / (1000 * 60 * 60 * 24)
    );
    const weeks = Math.max(1, Math.round(days / 7));
    notices.push(
      `이 주제는 약 ${weeks}주 전에 쓰신 글과 비슷해 보여요. 다른 각도로 써드릴까요?`
    );
    extraAngle =
      extraAngle ??
      "예전 글과 겹치지 않도록 추천 포인트·후기 톤·방문 목적 중 하나만 골라 깊게 써 주세요.";
  }

  const kst = getKstContext();

  let result: { title: string; body: string };
  try {
    result = await generateBlogJson({
      region,
      businessType,
      dateLabel: kst.dateLabel,
      weekdayLabel: kst.weekdayLabel,
      seasonTag: kst.seasonTag,
      seasonDescription: kst.seasonDescription,
      userLine,
      extraAngle,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "글 생성에 실패했습니다. 잠시 후 다시 시도해 주세요." }, { status: 502 });
  }

  const suggestedKeywords = suggestUnusedKeywords(`${result.title}\n${result.body}`, 6);
  const fullCombined = `${result.title}\n\n${result.body}`;
  const lowQualityHits = findLowQualityRanges(fullCombined);

  await db.insert(posts).values({
    userId: session.user.id,
    title: result.title,
    body: result.body,
    themeSlug: themeSlug ?? null,
    userPrompt: freeText ?? null,
    seasonTag: kst.seasonTag,
    inputEmbedding,
  });

  await incrementGenerationCount(session.user.id);

  return NextResponse.json({
    title: result.title,
    body: result.body,
    notices,
    similarity: bestPost ? { score: bestSim, threshold: SIMILARITY_THRESHOLD } : null,
    suggestedKeywords,
    seasonTag: kst.seasonTag,
    usageHint: plan === "basic" ? "베이직: 이번 달 생성 한도가 줄었습니다. 성과가 좋으면 무제한 스탠다드도 검토해 보세요." : null,
    lowQualityHits,
  });
}
