/** 서버 기준 한국 시간으로 계절·요일 레이블 */

function parseKstYmd(now: Date): { y: number; m: number; d: number } {
  const iso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const [y, m, d] = iso.split("-").map((x) => Number(x));
  return { y, m, d };
}

export function getKstContext(now = new Date()): {
  dateLabel: string;
  weekdayLabel: string;
  seasonTag: string;
  seasonDescription: string;
} {
  const { y, m, d } = parseKstYmd(now);
  const weekdayLabel = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    weekday: "long",
  }).format(now);

  let seasonTag: string;
  let seasonDescription: string;
  if (m >= 3 && m <= 5) {
    seasonTag = "봄";
    seasonDescription = "따뜻해지는 봄 시즌";
  } else if (m >= 6 && m <= 8) {
    seasonTag = "여름";
    seasonDescription = "더운 여름철";
  } else if (m >= 9 && m <= 11) {
    seasonTag = "가을";
    seasonDescription = "선선한 가을 분위기";
  } else {
    seasonTag = "겨울";
    seasonDescription = "추운 겨울철";
  }

  return {
    dateLabel: `${y}년 ${m}월 ${d}일`,
    weekdayLabel,
    seasonTag,
    seasonDescription,
  };
}

export function currentYearMonthKST(now = new Date()): string {
  const { y, m } = parseKstYmd(now);
  return `${y}-${String(m).padStart(2, "0")}`;
}
