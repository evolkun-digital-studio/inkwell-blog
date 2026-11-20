"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Loader2 } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { formatDate } from "@/lib/utils";

type C = { id: string; body: string; createdAt: string | Date; name: string };

/** Guest comments: anyone can respond with a name; new comments wait for approval. */
export function Comments({ postId, initial }: { postId: string; initial: C[] }) {
  const t = useTranslations("article");
  const locale = useLocale();
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !body.trim()) return;
    setBusy(true); setErr("");
    try {
      const r = await fetch(`/api/posts/${postId}/comments`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, body, website }),
      });
      if (r.status === 429) setErr(t("commentRate"));
      else if (!r.ok) setErr(t("commentError"));
      else { setSent(true); setBody(""); }
    } catch {
      setErr(t("commentError"));
    }
    setBusy(false);
  };

  const field = "field";
  return (
    <section id="responses" className="scroll-mt-24">
      <h2 className="text-[24px] leading-tight tracking-[-0.02em] text-ink [font-weight:500]">{t("responses", { n: initial.length })}</h2>

        {sent ? (
          <div className="tile mt-6 flex items-start gap-3 p-6 text-[15px] text-ink" role="status">
            <Check size={20} strokeWidth={1.5} className="mt-0.5 shrink-0" aria-hidden />
            <div>
              <p className="[font-weight:500]">{t("commentPendingTitle")}</p>
              <p className="mt-0.5 text-ink-soft">{t("commentPending")}</p>
              <button type="button" onClick={() => setSent(false)} className="mt-2 min-h-11 text-accent underline-offset-4 hover:underline">{t("writeAnother")}</button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="tile relative mt-6 space-y-4 p-6">
            <label className="block text-[14px] text-ink">
              <span className="mb-1.5 block">{t("yourName")}</span>
              <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={field} />
            </label>
            <label className="block text-[14px] text-ink">
              <span className="mb-1.5 block">{t("comment")}</span>
              <textarea required maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} placeholder={t("writeResponse")} rows={4} className={`${field} resize-y`} />
            </label>
            {/* honeypot: hidden from people, irresistible to bots */}
            <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden>
              <label>Website <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" /></label>
            </div>
            {err && <p className="text-[14px] text-[#B3261E] dark:text-[#F2B8B5]" role="alert">{err}</p>}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[14px] text-ink-soft">{t("moderationNote")}</p>
              <button disabled={busy || !name.trim() || !body.trim()} className="pill-primary pill-sm">
                {busy && <Loader2 size={15} strokeWidth={1.5} className="animate-spin" aria-hidden />} {t("respond")}
              </button>
            </div>
          </form>
        )}

      {initial.length === 0 ? (
        <p className="mt-8 text-[15px] text-ink-soft">{t("noResponses")}</p>
      ) : (
        <ul className="mt-6 divide-y divide-line">
          {initial.map((c) => (
            <li key={c.id} className="py-6">
              <div className="flex items-center gap-3 text-[15px]"><Avatar name={c.name} size={32} />
                <div className="min-w-0"><p className="truncate text-ink">{c.name}</p><p className="text-[13px] text-ink-soft" suppressHydrationWarning>{formatDate(c.createdAt, locale)}</p></div>
              </div>
              <p className="mt-3 whitespace-pre-line text-[16px] leading-relaxed text-ink [overflow-wrap:anywhere]">{c.body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
