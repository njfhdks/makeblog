/**
 * 부산대 한국어 맞춤법/문법 검사기 (https://speller.cs.pusan.ac.kr) 연동.
 * 응답은 HTML 내 `data = {...}` JSON — 비공식 엔드포인트이므로 변경될 수 있음.
 */

const SPELLER_URL = "https://speller.cs.pusan.ac.kr/results";

export type SpellerErrLf = {
  start: number;
  end: number;
  orgStr: string;
  candWord: string;
  help: string;
};

function toCrlf(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\n/g, "\r\n");
}

/** CRLF 문자열의 인덱스를 원본 LF 표시 기준 인덱스로 변환 */
function crlfIndexToLfIndex(crlf: string, idx: number): number {
  return crlf.slice(0, idx).replace(/\r/g, "").length;
}

function extractDataJson(html: string): unknown {
  const marker = "data = ";
  const i = html.indexOf(marker);
  if (i === -1) {
    throw new Error("맞춤법 응답에서 데이터를 찾지 못했습니다.");
  }
  let p = i + marker.length;
  while (p < html.length && /\s/.test(html[p])) p++;
  const start = p;
  const head = html[p];
  if (head !== "{" && head !== "[") {
    throw new Error("맞춤법 응답 형식이 예상과 다릅니다.");
  }
  let depth = 0;
  for (; p < html.length; p++) {
    const c = html[p];
    if (c === "{" || c === "[") depth++;
    else if (c === "}" || c === "]") {
      depth--;
      if (depth === 0) {
        return JSON.parse(html.slice(start, p + 1));
      }
    }
  }
  throw new Error("맞춤법 JSON 구간을 끝까지 읽지 못했습니다.");
}

function normalizeErrInfo(raw: unknown): {
  errInfo: {
    start: number;
    end: number;
    orgStr?: string;
    candWord?: string;
    help?: string;
  }[];
} {
  const root = Array.isArray(raw) ? raw[0] : raw;
  if (!root || typeof root !== "object") {
    return { errInfo: [] };
  }
  const errInfo = (root as { errInfo?: unknown }).errInfo;
  if (!Array.isArray(errInfo)) return { errInfo: [] };
  return { errInfo: errInfo as { start: number; end: number; orgStr?: string; candWord?: string; help?: string }[] };
}

/** 길이 제한(부산대 검사기는 긴 글에서 오류가 나기 쉬워 줄 단위로 나눔) */
function chunkRangesLf(text: string, maxChars = 2800): { start: number; end: number }[] {
  if (text.length <= maxChars) return [{ start: 0, end: text.length }];
  const ranges: { start: number; end: number }[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + maxChars, text.length);
    if (end < text.length) {
      const nl = text.lastIndexOf("\n", end - 1);
      if (nl > start) end = nl + 1;
    }
    ranges.push({ start, end });
    start = end;
  }
  return ranges;
}

async function spellOneChunk(crlfChunk: string): Promise<SpellerErrLf[]> {
  const body = new URLSearchParams();
  body.set("text1", crlfChunk);

  const res = await fetch(SPELLER_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      Accept: "text/html,application/xhtml+xml",
    },
    body: body.toString(),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`맞춤법 서버 응답 오류 (${res.status})`);
  }

  const html = await res.text();
  const parsed = extractDataJson(html);
  const { errInfo } = normalizeErrInfo(parsed);

  return errInfo.map((e) => ({
    start: crlfIndexToLfIndex(crlfChunk, Number(e.start)),
    end: crlfIndexToLfIndex(crlfChunk, Number(e.end)),
    orgStr: String(e.orgStr ?? ""),
    candWord: String(e.candWord ?? ""),
    help: String(e.help ?? ""),
  }));
}

/**
 * 표시용 LF 텍스트에 대해 검사. 내부에서 CRLF로 변환해 API 호출 후 인덱스는 LF 기준으로 반환.
 * 긴 글은 어절 단위로 나눠 호출.
 */
export async function checkSpellingLf(displayText: string): Promise<SpellerErrLf[]> {
  const lf = displayText.replace(/\r\n/g, "\n");
  const ranges = chunkRangesLf(lf, 2800);
  const out: SpellerErrLf[] = [];

  for (const { start, end } of ranges) {
    const chunk = lf.slice(start, end);
    const crlf = toCrlf(chunk);
    const errs = await spellOneChunk(crlf);
    for (const e of errs) {
      out.push({
        start: start + e.start,
        end: start + e.end,
        orgStr: e.orgStr,
        candWord: e.candWord,
        help: e.help,
      });
    }
  }

  out.sort((a, b) => a.start - b.start || b.end - a.end);
  return out;
}
