import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { checkSpellingLf } from "@/lib/speller-pusan";

const bodySchema = z.object({
  text: z.string().min(1).max(120_000),
});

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
    return NextResponse.json({ error: "검사할 텍스트를 확인해 주세요." }, { status: 400 });
  }

  try {
    const errors = await checkSpellingLf(parsed.data.text);
    return NextResponse.json({ errors });
  } catch (e) {
    console.error(e);
    const message = e instanceof Error ? e.message : "맞춤법 검사에 실패했습니다.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
