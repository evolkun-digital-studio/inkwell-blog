"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Loader2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { CONTACT_SUBJECTS, ContactSchema, type ContactSubject } from "@/lib/contact";
import { cn } from "@/lib/utils";

type Field = "name" | "email" | "message";

export function ContactForm() {
  const t = useTranslations("contact");
  const locale = useLocale();
  const [v, setV] = useState({ name: "", email: "", subject: "general" as ContactSubject, message: "", website: "" });
  const [errors, setErrors] = useState<Partial<Record<Field, boolean>>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [formError, setFormError] = useState("");
  const [sentTo, setSentTo] = useState("");

  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    if (k in errors) setErrors((x) => ({ ...x, [k]: false }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const check = ContactSchema.safeParse({ ...v, locale });
    if (!check.success) {
      const bad = Object.fromEntries(check.error.issues.map((i) => [String(i.path[0]), true]));
      setErrors(bad);
      document.getElementById(`c-${Object.keys(bad)[0]}`)?.focus();
      return;
    }
    setStatus("sending");
    try {
      const r = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...v, locale }) });
      if (r.status === 429) { setFormError(t("errorRate")); setStatus("idle"); return; }
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        if (Array.isArray(d.fields)) setErrors(Object.fromEntries(d.fields.map((f: string) => [f, true])));
        setFormError(t("errorGeneric")); setStatus("idle"); return;
      }
      setSentTo(v.email);
      setV((x) => ({ ...x, message: "" }));
      setStatus("sent");
    } catch {
      setFormError(t("errorGeneric")); setStatus("idle");
    }
  };

  const field = (bad?: boolean) => cn("field", bad && "border-[#B3261E] dark:border-[#F2B8B5]");
  const label = "mb-2 flex items-baseline justify-between text-[14px] text-ink";
  const err = (k: Field, msg: string) => errors[k] && <p id={`c-${k}-err`} className="mt-1.5 text-[14px] text-[#B3261E] dark:text-[#F2B8B5]" role="alert">{msg}</p>;

  return (
    status === "sent" ? (
        <div role="status" className="tile flex flex-col items-start px-7 py-10">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink text-canvas"><Check size={20} strokeWidth={1.5} aria-hidden /></span>
          <p className="mt-5 text-[22px] leading-tight text-ink [font-weight:500]">{t("successTitle")}</p>
          <p className="mt-2 text-[16px] text-ink-soft [overflow-wrap:anywhere]">{t("successText", { email: sentTo })}</p>
          <button type="button" onClick={() => setStatus("idle")} className="pill-secondary mt-6">{t("sendAnother")}</button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="relative space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="c-name" className={label}>{t("name")} <span className="text-[12px] text-ink-soft">{t("required")}</span></label>
              <input id="c-name" value={v.name} onChange={set("name")} autoComplete="name" maxLength={80} required aria-invalid={!!errors.name}
                aria-describedby={errors.name ? "c-name-err" : undefined} className={field(errors.name)} />
              {err("name", t("errorName"))}
            </div>
            <div>
              <label htmlFor="c-email" className={label}>{t("email")} <span className="text-[12px] text-ink-soft">{t("required")}</span></label>
              <input id="c-email" type="email" value={v.email} onChange={set("email")} autoComplete="email" maxLength={200} required aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "c-email-err" : undefined} className={field(errors.email)} />
              {err("email", t("errorEmail"))}
            </div>
          </div>
          <div>
            <label htmlFor="c-subject" className={label}>{t("subject")}</label>
            <select id="c-subject" value={v.subject} onChange={set("subject")} className={field()}>
              {CONTACT_SUBJECTS.map((s) => <option key={s} value={s}>{t(`subject_${s}`)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="c-message" className={label}>{t("message")} <span className="text-[12px] text-ink-soft">{v.message.length}/5000</span></label>
            <textarea id="c-message" value={v.message} onChange={set("message")} rows={6} maxLength={5000} required placeholder={t("messagePh")} aria-invalid={!!errors.message}
              aria-describedby={errors.message ? "c-message-err" : undefined} className={cn(field(errors.message), "resize-y")} />
            {err("message", t("errorMessage"))}
          </div>
          {/* honeypot: hidden from people, irresistible to bots */}
          <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden>
            <label>{t("honeypot")} <input tabIndex={-1} autoComplete="off" name="website" value={v.website} onChange={set("website")} /></label>
          </div>
          {formError && <p className="rounded-2xl bg-surface px-4 py-3 text-[14px] text-[#B3261E] dark:text-[#F2B8B5]" role="alert">{formError}</p>}
          <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] text-ink-soft">
              {t.rich("privacyNote", { link: (chunks) => <Link href="/privacy-policy" className="text-accent underline underline-offset-2">{chunks}</Link> })}
            </p>
            <button disabled={status === "sending"} className="pill-primary">
              {status === "sending" && <Loader2 size={16} strokeWidth={1.5} className="animate-spin" aria-hidden />}
              {status === "sending" ? t("sending") : t("send")}
            </button>
          </div>
        </form>
      )
  );
}
