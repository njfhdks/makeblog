import OpenAI from "openai";
import { buildSystemPrompt } from "@/lib/prompts/naver-blog-system";

let client: OpenAI | null = null;

function getClient(): OpenAI {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not set");
  }
  if (!client) client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}

export async function embedText(text: string): Promise<number[]> {
  const c = getClient();
  const res = await c.embeddings.create({
    model: "text-embedding-3-small",
    input: text,
  });
  const v = res.data[0]?.embedding;
  if (!v) throw new Error("임베딩을 가져오지 못했습니다.");
  return v;
}

export type GenerationContext = {
  region: string;
  businessType: string;
  dateLabel: string;
  weekdayLabel: string;
  seasonTag: string;
  seasonDescription: string;
  userLine: string;
  extraAngle?: string;
};

export async function generateBlogJson(ctx: GenerationContext): Promise<{ title: string; body: string }> {
  const c = getClient();
  const system = buildSystemPrompt({
    region: ctx.region,
    businessType: ctx.businessType,
    dateLabel: ctx.dateLabel,
    weekdayLabel: ctx.weekdayLabel,
    seasonTag: ctx.seasonTag,
    seasonDescription: ctx.seasonDescription,
    extraAngle: ctx.extraAngle,
  });

  const user = `오늘 쓸 글의 요청입니다. 아래 내용을 반영해 주세요:\n${ctx.userLine}`;

  const res = await c.chat.completions.create({
    model: "gpt-4o-mini",
    temperature: ctx.extraAngle ? 0.9 : 0.75,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
  const raw = res.choices[0]?.message?.content;
  if (!raw) throw new Error("모델 응답이 비었습니다.");
  let parsed: { title?: string; body?: string };
  try {
    parsed = JSON.parse(raw) as { title?: string; body?: string };
  } catch {
    throw new Error("JSON 파싱에 실패했습니다.");
  }
  if (!parsed.title || !parsed.body) {
    throw new Error("title 또는 body가 없습니다.");
  }
  return { title: parsed.title, body: parsed.body };
}
