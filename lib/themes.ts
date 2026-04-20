export const THEME_OPTIONS: { slug: string; label: string; promptHint: string }[] = [
  { slug: "rainy_day", label: "비 오는 날", promptHint: "비 오는 날에 방문하기 좋다는 분위기, 위로/따뜻함" },
  { slug: "company_dinner", label: "회식 / 모임", promptHint: "직장 회식·동호회 모임에 맞는 분위기" },
  { slug: "family_outing", label: "가족 외식", promptHint: "가족 단위 외식, 편안하고 부담 없는 느낌" },
  { slug: "lunch_special", label: "점심 특선", promptHint: "점심시간 방문, 가성비·속도 강조" },
  { slug: "weekend", label: "주말 외출", promptHint: "주말 나들이·여유로운 식사" },
  { slug: "date", label: "데이트", promptHint: "부담 없는 데이트 분위기" },
];

export function themeBySlug(slug: string | undefined) {
  if (!slug) return undefined;
  return THEME_OPTIONS.find((t) => t.slug === slug);
}
