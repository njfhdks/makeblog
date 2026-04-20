/** 업종 무관하게 추천 가능한 롱테일 후보 (본문에 없으면 추천) */
export const KEYWORD_POOL: string[] = [
  "회식자리",
  "가족외식",
  "단체석",
  "주차",
  "단골혜택",
  "점심특선",
  "비오는날",
  "주말외식",
  "포장",
  "예약",
  "신메뉴",
  "딸기시즌",
  "산지직송",
];

export function suggestUnusedKeywords(text: string, limit = 5): string[] {
  const haystack = text.replace(/\s+/g, "");
  return KEYWORD_POOL.filter((kw) => !haystack.includes(kw)).slice(0, limit);
}
