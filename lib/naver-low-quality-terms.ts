/** 네이버 블로그 저품질·광고성으로 분류되기 쉬운 표현 (참고용 하드코딩 목록) */
export const NAVER_LOW_QUALITY_TERMS: string[] = [
  "클릭",
  "구매",
  "할인",
  "이벤트",
  "무료",
  "공짜",
  "최저가",
  "특가",
  "세일",
  "프로모션",
  "링크",
  "지금 바로",
  "한정",
  "마감임박",
  "후기작성",
  "리뷰이벤트",
  "카톡",
  "오픈채팅",
  "DM",
  "문의환영",
  "예약필수",
  "전화주세요",
  "방문포장",
  "배달",
  "쿠폰",
  "적립",
  "멤버십",
  "가입",
  "구독",
  "알림설정",
  "팔로우",
  "좋아요",
  "공유",
  "추천인",
  "제휴",
  "협찬",
  "원고료",
  "광고",
];

export type LowQualityRange = { start: number; end: number; term: string };

/** `fullText` 기준(제목+\n\n+본문)으로 금칙어 구간 수집 후 겹침 병합 */
export function findLowQualityRanges(fullText: string): LowQualityRange[] {
  const hits: LowQualityRange[] = [];
  for (const term of NAVER_LOW_QUALITY_TERMS) {
    const t = term.trim();
    if (!t) continue;
    let from = 0;
    while (from < fullText.length) {
      const i = fullText.indexOf(t, from);
      if (i === -1) break;
      hits.push({ start: i, end: i + t.length, term: t });
      from = i + Math.max(1, t.length);
    }
  }
  hits.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: LowQualityRange[] = [];
  for (const h of hits) {
    const last = merged[merged.length - 1];
    if (last && h.start < last.end) {
      last.end = Math.max(last.end, h.end);
      if (!last.term.includes(h.term)) last.term = `${last.term}·${h.term}`;
    } else {
      merged.push({ ...h });
    }
  }
  return merged;
}
