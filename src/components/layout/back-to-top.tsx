"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowUp } from "lucide-react";

export function BackToTop() {
  const t = useTranslations("nav");
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 900);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  if (!show) return null;
  return (
    <button type="button" onClick={() => window.scrollTo({ top: 0 })} aria-label={t("backToTop")} title={t("backToTop")}
      className="fixed bottom-20 right-4 z-30 flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink transition-colors duration-150 hover:bg-surface-2 sm:bottom-8 sm:right-8">
      <ArrowUp size={20} strokeWidth={1.5} aria-hidden />
    </button>
  );
}
