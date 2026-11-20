"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PlagResult } from "./types";

export function ScoreRing({ score, threshold, size = 120 }: { score: number | null; threshold: number; size?: number }) {
  const r = (size - 12) / 2;
  const c = 2 * Math.PI * r;
  const ok = score !== null && score >= threshold;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={score === null ? "Not checked" : `${score}% original`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#F2F2F2" strokeWidth="10" />
      {score !== null && (
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={ok ? "#4E6B44" : "#E5484D"} strokeWidth="10" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: "stroke-dashoffset .6s ease" }} />
      )}
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fontSize={size / 4.2} fontWeight="400" fill="#2F3A2C">{score === null ? "–" : `${score}%`}</text>
    </svg>
  );
}

export function PlagPanel({ result, runCheck, fix, words }: {
  result: PlagResult | null; runCheck: () => Promise<PlagResult | null>; fix: (r: PlagResult) => Promise<PlagResult | null>; words: number;
}) {
  const t = useTranslations("plag");
  const [busy, setBusy] = useState<null | "check" | "fix">(null);
  const threshold = result?.threshold ?? 85;

  const check = async () => { setBusy("check"); await runCheck(); setBusy(null); };
  const remove = async () => { if (!result) return; setBusy("fix"); await fix(result); setBusy(null); };

  return (
    <div>
      <div className="flex items-center gap-6">
        <ScoreRing score={result?.score ?? null} threshold={threshold} size={96} />
        <div className="text-sm">
          <p className="">{result ? `${result.score}% ${t("original")}` : t("notChecked")}</p>
          {result && <p className="mt-1 text-ink-soft">{result.matches.length ? t("matches", { n: result.matches.length }) : t("noMatches")}</p>}
          {result && <p className="mt-2 text-xs text-ink-faint">{t("provider", { p: result.provider })}</p>}
        </div>
      </div>
      <p className="mt-4 text-xs text-ink-soft">{t("threshold", { n: threshold })}</p>

      <div className="mt-6 space-y-2">
        <button onClick={check} disabled={!!busy || words < 30}
          className="flex w-full items-center justify-center gap-2 rounded-full border border-ink py-2.5 text-sm hover:bg-[#F9F9F9] disabled:opacity-40">
          {busy === "check" ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} {busy === "check" ? t("checking") : result ? t("recheck") : t("check")}
        </button>
        {words < 30 && <p className="text-center text-xs text-ink-soft">{t("minWords")}</p>}
        {result && result.matches.length > 0 && (
          <button onClick={remove} disabled={!!busy}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-ink py-2.5 text-sm text-white hover:bg-black disabled:opacity-40">
            {busy === "fix" ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} {busy === "fix" ? t("removing") : t("remove")}
          </button>
        )}
      </div>

      {result && result.matches.length > 0 && (
        <ul className="mt-8 space-y-4">
          {result.matches.map((m, i) => (
            <li key={i} className={cn("rounded-md border-l-[3px] bg-[#FFF5F5] p-3", m.similarity >= 70 ? "border-red-500" : "border-orange-400")}>
              <p className="font-serif text-sm leading-6">“{m.sentence}”</p>
              <p className="mt-2 flex items-center gap-1 text-xs text-ink-soft">
                {m.similarity}% · {t("source")}:{" "}
                {m.url ? <a href={m.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">{m.internal ? t("internal") : m.source} <ExternalLink size={11} /></a> : m.source}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
