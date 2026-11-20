"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Globe } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { languageNames, locales, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({ variant = "menu" }: { variant?: "menu" | "list" }) {
  const t = useTranslations("nav");
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  // Article slugs differ per language, so article pages switch to the home page (translations are linked on the page).
  const go = (l: Locale) => {
    const target = /^\/@[^/]+\/.+/.test(pathname) ? "/" : pathname;
    router.replace(target, { locale: l });
    setOpen(false);
  };

  if (variant === "list") {
    return (
      <div>
        <p className="mb-2 text-[13px] text-ink-soft">{t("language")}</p>
        <div className="flex gap-2" role="group" aria-label={t("language")}>
          {locales.map((l) => (
            <button type="button" key={l} onClick={() => go(l)} lang={l} aria-pressed={l === locale} title={languageNames[l]} className="chip min-w-12 justify-center">
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((v) => !v)} className="icon-btn" aria-haspopup="menu" aria-expanded={open} aria-label={t("language")}>
        <Globe size={19} strokeWidth={1.5} aria-hidden /> <span aria-hidden>{locale.toUpperCase()}</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-12 z-50 w-44 rounded-2xl border border-line bg-canvas p-1.5">
          {locales.map((l) => (
            <button type="button" key={l} role="menuitemradio" aria-checked={l === locale} onClick={() => go(l)} lang={l}
              className={cn("flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-left text-[15px] hover:bg-surface", l === locale ? "text-ink" : "text-ink-soft")}>
              {languageNames[l]} {l === locale && <Check size={16} strokeWidth={1.5} className="text-accent" aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
