import Link from "next/link";
import { SITE_HOST, getSiteDisplayName } from "@/lib/site";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <main className="mx-auto flex max-w-3xl flex-col gap-8 px-6 py-20">
        <p className="text-sm font-medium text-emerald-700">
          {getSiteDisplayName()} <span className="text-zinc-500">({SITE_HOST})</span>
        </p>
        <p className="text-sm text-zinc-500">소상공인 전용</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          네이버 블로그 글, 버튼 한 번에 10초 만에
        </h1>
        <p className="text-lg leading-relaxed text-zinc-600">
          지역·업종을 한 번만 넣으면 매번 자동으로 반영됩니다. 비 오는 날, 회식, 가족 외식 같은
          테마를 누르거나, 오늘의 상황을 한 줄만 적어도 사장님 말투로 정리된 글과 사진 위치
          가이드까지 같이 드립니다. (MVP: 복사 후 네이버 블로그에 붙여넣기)
        </p>
        <div>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800"
          >
            앱으로 가기
          </Link>
        </div>
      </main>
    </div>
  );
}
