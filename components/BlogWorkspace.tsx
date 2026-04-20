"use client";

import { signIn, signOut, useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BlogPostResult } from "@/components/BlogPostResult";
import type { LowQualityRange } from "@/lib/naver-low-quality-terms";
import { SITE_HOST, getSiteDisplayName } from "@/lib/site";
import { THEME_OPTIONS } from "@/lib/themes";

type Profile = {
  email: string | null;
  name: string | null;
  region: string;
  businessType: string;
  plan: string;
};

type HistoryItem = { id: string; title: string; createdAt: string; themeSlug: string | null };

export function BlogWorkspace() {
  const { data: session, status } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [freeText, setFreeText] = useState("");
  const [selectedTheme, setSelectedTheme] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [resultTitle, setResultTitle] = useState<string | null>(null);
  const [resultBody, setResultBody] = useState<string | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  const [keywords, setKeywords] = useState<string[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [lowQualityHits, setLowQualityHits] = useState<LowQualityRange[]>([]);

  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupRegion, setSignupRegion] = useState("");
  const [signupBiz, setSignupBiz] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [profileRegion, setProfileRegion] = useState("");
  const [profileBiz, setProfileBiz] = useState("");
  const [googleAuth, setGoogleAuth] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  const loadProfile = useCallback(async () => {
    const res = await fetch("/api/me");
    if (!res.ok) return;
    const data = (await res.json()) as Profile;
    setProfile(data);
    setProfileRegion(data.region);
    setProfileBiz(data.businessType);
  }, []);

  const loadHistory = useCallback(async () => {
    const res = await fetch("/api/posts");
    if (!res.ok) return;
    const data = (await res.json()) as { items: HistoryItem[] };
    setHistory(data.items);
  }, []);

  useEffect(() => {
    void fetch("/api/features")
      .then((r) => r.json())
      .then((d: { googleAuth?: boolean }) => setGoogleAuth(Boolean(d.googleAuth)))
      .catch(() => setGoogleAuth(false));
  }, []);

  useEffect(() => {
    if (session?.user) {
      void loadProfile();
      void loadHistory();
    } else {
      setProfile(null);
      setHistory([]);
    }
  }, [session, loadProfile, loadHistory]);

  const fullText = useMemo(() => {
    const parts = [resultTitle, resultBody].filter(Boolean);
    return parts.join("\n\n");
  }, [resultTitle, resultBody]);

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: signupEmail,
        password: signupPassword,
        region: signupRegion,
        businessType: signupBiz,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setAuthError((data as { error?: string }).error ?? "가입에 실패했습니다.");
      return;
    }
    await signIn("credentials", {
      email: signupEmail,
      password: signupPassword,
      redirect: false,
    });
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    const res = await signIn("credentials", {
      email: loginEmail,
      password: loginPassword,
      redirect: false,
    });
    if (res?.error) setAuthError("이메일 또는 비밀번호를 확인해 주세요.");
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileError(null);
    const res = await fetch("/api/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ region: profileRegion, businessType: profileBiz }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setProfileError((data as { error?: string }).error ?? "저장에 실패했습니다.");
      return;
    }
    await loadProfile();
  }

  async function handleGenerate() {
    setError(null);
    setNotices([]);
    setKeywords([]);
    setResultTitle(null);
    setResultBody(null);
    setLowQualityHits([]);
    if (!session?.user) {
      setError(
        "글 생성과 저장은 로그인 후에 가능합니다. 상단의 「로그인 · 회원가입」을 눌러 주세요."
      );
      setAuthOpen(true);
      return;
    }
    if (!profile?.region?.trim() || !profile?.businessType?.trim()) {
      setError("지역·업종을 먼저 입력하고 저장해 주세요.");
      return;
    }
    if (!selectedTheme && !freeText.trim()) {
      setError("테마를 고르거나 자유 입력에 한 줄 이상 적어 주세요.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          themeSlug: selectedTheme,
          freeText: freeText.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error ?? "생성에 실패했습니다.");
        return;
      }
      setResultTitle((data as { title: string }).title);
      setResultBody((data as { body: string }).body);
      setLowQualityHits((data as { lowQualityHits?: LowQualityRange[] }).lowQualityHits ?? []);
      setNotices((data as { notices?: string[] }).notices ?? []);
      setKeywords((data as { suggestedKeywords?: string[] }).suggestedKeywords ?? []);
      await loadHistory();
      await loadProfile();
    } finally {
      setLoading(false);
    }
  }

  async function copyResult() {
    await navigator.clipboard.writeText(fullText);
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 py-10">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-medium text-zinc-500">
            {getSiteDisplayName()} · {SITE_HOST}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-zinc-900">네이버 블로그 글 도우미</h1>
          <p className="mt-1 text-sm text-zinc-600">
            테마와 요청을 고른 뒤 글 초안과 사진 위치 가이드를 받습니다. 저장·히스토리는 로그인 후에요.
          </p>
          {status === "loading" && (
            <p className="mt-1 text-xs text-zinc-400">세션 확인 중…</p>
          )}
          {session?.user && (
            <p className="mt-2 text-sm text-zinc-600">
              {profile?.email ?? session.user.email} · 플랜: {profile?.plan ?? "…"}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {session?.user ? (
            <button
              type="button"
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50"
              onClick={() => signOut({ callbackUrl: "/" })}
            >
              로그아웃
            </button>
          ) : (
            <button
              type="button"
              className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm text-white hover:bg-zinc-800"
              onClick={() => setAuthOpen((o) => !o)}
            >
              {authOpen ? "로그인 닫기" : "로그인 · 회원가입"}
            </button>
          )}
        </div>
      </header>

      {!session?.user && authOpen && (
        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-zinc-900">로그인 · 회원가입</p>
          <p className="mt-1 text-xs text-zinc-500">저장·글 생성·히스토리를 쓰려면 필요합니다.</p>
          {authError && <p className="mt-3 text-sm text-red-600">{authError}</p>}
          <div className="mt-4 grid gap-8 md:grid-cols-2">
            <form className="space-y-3" onSubmit={handleSignup}>
              <h2 className="font-medium text-zinc-900">회원가입</h2>
              <label className="block text-sm text-zinc-600">
                이메일
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2"
                  type="email"
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  required
                />
              </label>
              <label className="block text-sm text-zinc-600">
                비밀번호 (6자 이상)
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2"
                  type="password"
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </label>
              <label className="block text-sm text-zinc-600">
                지역 (예: 전남 목포시)
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2"
                  value={signupRegion}
                  onChange={(e) => setSignupRegion(e.target.value)}
                  required
                />
              </label>
              <label className="block text-sm text-zinc-600">
                업종 (예: 흑돼지 고깃집)
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2"
                  value={signupBiz}
                  onChange={(e) => setSignupBiz(e.target.value)}
                  required
                />
              </label>
              <button
                type="submit"
                className="w-full rounded-lg bg-emerald-600 py-2 text-sm font-medium text-white hover:bg-emerald-700"
              >
                가입하기
              </button>
            </form>

            <form className="space-y-3" onSubmit={handleLogin}>
              <h2 className="font-medium text-zinc-900">로그인</h2>
              <label className="block text-sm text-zinc-600">
                이메일
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2"
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  required
                />
              </label>
              <label className="block text-sm text-zinc-600">
                비밀번호
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2"
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                />
              </label>
              <button
                type="submit"
                className="w-full rounded-lg bg-zinc-900 py-2 text-sm font-medium text-white hover:bg-zinc-800"
              >
                로그인
              </button>
            </form>
          </div>
          {googleAuth && (
            <div className="mt-6 text-center">
              <button
                type="button"
                className="text-sm text-zinc-600 underline"
                onClick={() => signIn("google")}
              >
                Google로 계속하기
              </button>
            </div>
          )}
        </section>
      )}

      <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="font-medium text-zinc-900">프로필</h2>
        <p className="mt-1 text-sm text-zinc-500">
          {session?.user
            ? "지역·업종은 글 생성 시마다 자동 반영됩니다. 구글만 연동한 경우 여기서 꼭 채워 주세요."
            : "로그인 후 지역·업종을 저장하면 글 생성에 사용됩니다."}
        </p>
        <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={saveProfile}>
          <label className="text-sm text-zinc-600">
            지역
            <input
              className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2"
              value={profileRegion}
              onChange={(e) => setProfileRegion(e.target.value)}
              disabled={!session?.user}
              required={!!session?.user}
            />
          </label>
          <label className="text-sm text-zinc-600">
            업종
            <input
              className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2"
              value={profileBiz}
              onChange={(e) => setProfileBiz(e.target.value)}
              disabled={!session?.user}
              required={!!session?.user}
            />
          </label>
          <div className="sm:col-span-2 space-y-2">
            <button
              type="submit"
              disabled={!session?.user}
              className="rounded-md bg-zinc-100 px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              프로필 저장
            </button>
            {profileError && <p className="text-sm text-red-600">{profileError}</p>}
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="font-medium text-zinc-900">테마</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {THEME_OPTIONS.map((t) => (
            <button
              key={t.slug}
              type="button"
              onClick={() => setSelectedTheme(t.slug)}
              className={`rounded-full border px-3 py-1.5 text-sm ${
                selectedTheme === t.slug
                  ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                  : "border-zinc-200 hover:border-zinc-400"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <label className="mt-6 block text-sm font-medium text-zinc-800">
          자유 입력 (한 줄로도 가능)
          <textarea
            className="mt-2 min-h-[88px] w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
            placeholder="예: 오늘 비 오는데 해장국 분위기로 강조해줘"
            value={freeText}
            onChange={(e) => setFreeText(e.target.value)}
          />
        </label>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleGenerate()}
          className="mt-4 w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {loading ? "만드는 중…" : "글 생성"}
        </button>
      </section>

      {(notices.length > 0 || keywords.length > 0) && (
        <section className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          {notices.map((n, i) => (
            <p key={i}>{n}</p>
          ))}
          {keywords.length > 0 && (
            <p>
              <span className="font-medium">아직 본문에 안 쓴 키워드 아이디어:</span> {keywords.join(", ")}
            </p>
          )}
        </section>
      )}

      {resultBody && resultTitle && (
        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-medium text-zinc-900">결과</h2>
            <button
              type="button"
              className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm text-white hover:bg-zinc-800"
              onClick={() => void copyResult()}
            >
              제목+본문 복사
            </button>
          </div>
          <div className="mt-4">
            <BlogPostResult key={fullText} fullText={fullText} lowQualityHits={lowQualityHits} />
          </div>
        </section>
      )}

      <section className="rounded-xl border border-zinc-200 bg-zinc-50 p-6">
        <h2 className="font-medium text-zinc-900">최근 저장된 글</h2>
        <ul className="mt-3 space-y-2 text-sm text-zinc-700">
          {history.length === 0 && <li>아직 없습니다.</li>}
          {history.map((h) => (
            <li key={h.id} className="flex justify-between gap-2 border-b border-zinc-200 pb-2">
              <span className="font-medium">{h.title}</span>
              <span className="shrink-0 text-zinc-500">
                {new Date(h.createdAt).toLocaleString("ko-KR")}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
