"use client";

import { useMemo, useState } from "react";
import type { LowQualityRange } from "@/lib/naver-low-quality-terms";

export type SpellErrorUi = {
  start: number;
  end: number;
  orgStr: string;
  candWord: string;
  help: string;
};

function buildSegments(
  text: string,
  banned: LowQualityRange[],
  spell: SpellErrorUi[]
): { from: number; to: number; inBanned: boolean; spell?: SpellErrorUi }[] {
  const cuts = new Set<number>([0, text.length]);
  for (const r of banned) {
    cuts.add(Math.max(0, r.start));
    cuts.add(Math.min(text.length, r.end));
  }
  for (const r of spell) {
    cuts.add(Math.max(0, r.start));
    cuts.add(Math.min(text.length, r.end));
  }
  const sorted = [...cuts].sort((a, b) => a - b);
  const segs: { from: number; to: number; inBanned: boolean; spell?: SpellErrorUi }[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const from = sorted[i];
    const to = sorted[i + 1];
    if (from >= to) continue;
    const inBanned = banned.some((r) => r.start <= from && r.end >= to);
    const sp = spell.find((r) => r.start <= from && r.end >= to);
    segs.push({ from, to, inBanned, spell: sp });
  }
  return segs;
}

function spellTooltip(s: SpellErrorUi): string {
  const cand = s.candWord ? s.candWord.replace(/\|/g, ", ") : "(제안 없음)";
  const help = s.help ? s.help.replace(/\s+/g, " ").trim() : "";
  return [`수정 제안: ${cand}`, help].filter(Boolean).join("\n");
}

type Props = {
  fullText: string;
  lowQualityHits: LowQualityRange[];
};

export function BlogPostResult({ fullText, lowQualityHits }: Props) {
  const [spellErrors, setSpellErrors] = useState<SpellErrorUi[]>([]);
  const [spellBusy, setSpellBusy] = useState(false);
  const [spellMessage, setSpellMessage] = useState<string | null>(null);

  const segments = useMemo(
    () => buildSegments(fullText, lowQualityHits, spellErrors),
    [fullText, lowQualityHits, spellErrors]
  );

  async function runSpellCheck() {
    setSpellBusy(true);
    setSpellMessage(null);
    try {
      const res = await fetch("/api/spell-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: fullText }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        errors?: SpellErrorUi[];
        error?: string;
      };
      if (!res.ok) {
        setSpellMessage(data.error ?? "맞춤법 검사에 실패했습니다.");
        setSpellErrors([]);
        return;
      }
      setSpellErrors(data.errors ?? []);
      if (!(data.errors?.length ?? 0)) {
        setSpellMessage("교정이 필요한 구간을 찾지 못했습니다.");
      } else {
        setSpellMessage(null);
      }
    } catch {
      setSpellMessage("네트워크 오류입니다.");
      setSpellErrors([]);
    } finally {
      setSpellBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {lowQualityHits.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          <p className="font-medium">이 단어는 네이버 저품질에 영향을 줄 수 있어요</p>
          <p className="mt-1 text-xs text-amber-900/90">
            노란색으로 표시된 표현은 광고·낚시성 글처럼 보일 수 있어, 필요할 때만 자연스럽게 쓰는 것이 좋습니다.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={spellBusy}
          onClick={() => void runSpellCheck()}
          className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-900 hover:bg-zinc-50 disabled:opacity-60"
        >
          {spellBusy ? "맞춤법 검사 중…" : "맞춤법 검사"}
        </button>
        {spellErrors.length > 0 && (
          <span className="text-xs text-zinc-500">
            빨간 밑줄: 마우스를 올리면 수정 제안을 볼 수 있어요 (부산대 검사기)
          </span>
        )}
      </div>

      {spellMessage && <p className="text-sm text-zinc-600">{spellMessage}</p>}

      <div className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-zinc-800">
        {segments.map((seg, idx) => {
          const slice = fullText.slice(seg.from, seg.to);
          const classes: string[] = [];
          if (seg.inBanned) classes.push("bg-yellow-200", "rounded-sm", "px-0.5");
          if (seg.spell) {
            classes.push(
              "underline",
              "decoration-red-600",
              "decoration-2",
              "underline-offset-2"
            );
          }
          const title = seg.spell ? spellTooltip(seg.spell) : undefined;
          if (classes.length || title) {
            return (
              <span key={idx} className={classes.join(" ")} title={title}>
                {slice}
              </span>
            );
          }
          return <span key={idx}>{slice}</span>;
        })}
      </div>
    </div>
  );
}
