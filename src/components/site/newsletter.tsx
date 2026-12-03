"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Loader2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { NewsletterSchema } from "@/lib/newsletter";
import { cn } from "@/lib/utils";

/**
 * Newsletter panel: a full-width #F5F5F7 rounded block with a headline, one line of text, an inline pill email
 * field and a black pill button. Consent checkbox and honeypot as before; posts to /api/newsletter.
 */
export function Newsletter() {
  const t = useTranslations("newsletter");
  const locale = useLocale();
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [errors, setErrors] = useState<{ email?: boolean; consent?: boolean }>({});
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [formError, setFormError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const check = NewsletterSchema.safeParse({ email, consent, locale, website });
    if (!check.success) {
      const bad = Object.fromEntries(check.error.issues.map((i) => [String(i.path[0]), true]));
      setErrors(bad);
      document.getElementById(bad.email ? "nl-email" : "nl-consent")?.focus();
      return;
    }
    setStatus("sending");
    try {
      const r = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, consent, locale, website }) });
      if (r.status === 429) { setFormError(t("errorRate")); setStatus("idle"); return; }
      if (!r.ok) { setFormError(t("errorGeneric")); setStatus("idle"); return; }
      setStatus("done");
    } catch {
      setFormError(t("errorGeneric")); setStatus("idle");
    }
  };

  return (
    <section aria-labelledby="newsletter-title" className="mx-auto w-full max-w-page px-5 pb-20 sm:px-6 md:pb-32 lg:px-8">
      <div className="tile grid gap-10 px-6 py-12 sm:px-10 md:py-16 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-16 lg:px-16">
        <div className="min-w-0">
          <h2 id="newsletter-title" className="t-h2 text-[32px] text-ink">{t.rich("headline", { line: (text) => <span className="whitespace-nowrap">{text}</span>, br: () => <br /> })}</h2>
          <p className="t-body mt-4 text-ink-soft">{t("line")}</p>
        </div>

        {status === "done" ? (
          <div role="status" className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-canvas"><Check size={18} strokeWidth={1.5} aria-hidden /></span>
            <div>
              <p className="text-[20px] leading-snug text-ink [font-weight:500]">{t("doneTitle")}</p>
              <p className="mt-1 text-[15px] text-ink-soft [overflow-wrap:anywhere]">{t("doneText", { email })}</p>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="relative min-w-0">
            <label htmlFor="nl-email" className="sr-only">{t("emailLabel")}</label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input id="nl-email" type="email" inputMode="email" autoComplete="email" value={email} maxLength={200}
                onChange={(e) => { setEmail(e.target.value); setErrors((x) => ({ ...x, email: false })); }}
                aria-invalid={errors.email || undefined} aria-describedby={errors.email ? "nl-email-err" : undefined}
                className={cn("h-14 w-full min-w-0 flex-1 rounded-full border bg-canvas px-5 text-[28px] text-ink outline-none placeholder:text-ink-soft focus:border-accent sm:w-auto md:h-12 md:text-[16px]",
                  errors.email ? "border-[#B3261E]" : "border-transparent")} />
              <button type="submit" disabled={status === "sending"} className="pill-primary">
                {status === "sending" && <Loader2 size={16} strokeWidth={1.5} className="animate-spin" aria-hidden />}
                {t("subscribe")}
              </button>
            </div>
            {errors.email && <p id="nl-email-err" role="alert" className="mt-2 px-1 text-[14px] text-[#B3261E] dark:text-[#F2B8B5]">{t("errorEmail")}</p>}
            {/* honeypot */}
            <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label htmlFor="nl-website">Website</label>
              <input id="nl-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </div>
            <div className="mt-4 flex items-start gap-3 px-1">
              <input id="nl-consent" type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); setErrors((x) => ({ ...x, consent: false })); }}
                aria-invalid={errors.consent || undefined} aria-describedby={errors.consent ? "nl-consent-err" : undefined}
                className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded accent-[rgb(var(--c-ink))]" />
              <label htmlFor="nl-consent" className="cursor-pointer text-[14px] leading-relaxed text-ink-soft">
                {t.rich("consent", { link: (c) => <Link href="/privacy-policy" className="text-accent underline underline-offset-2">{c}</Link> })}
              </label>
            </div>
            {errors.consent && <p id="nl-consent-err" role="alert" className="mt-2 px-1 text-[14px] text-[#B3261E] dark:text-[#F2B8B5]">{t("errorConsent")}</p>}
            {formError && <p role="alert" className="mt-3 px-1 text-[14px] text-[#B3261E] dark:text-[#F2B8B5]">{formError}</p>}
          </form>
        )}
      </div>
    </section>
  );
}
