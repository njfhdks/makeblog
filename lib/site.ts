/** 확정 프로덕션 도메인 */
export const SITE_HOST = "makeblog.kr";
export const SITE_URL_PRODUCTION = `https://${SITE_HOST}`;

/**
 * 절대 URL 생성용 (메타·OG·링크). 로컬은 기본 localhost, 배포는 env 또는 makeblog.kr.
 */
export function getSiteUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim() || process.env.AUTH_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  if (process.env.NODE_ENV === "development") return "http://localhost:3000";
  return SITE_URL_PRODUCTION;
}

export function getSiteDisplayName(): string {
  return "MakeBlog";
}
