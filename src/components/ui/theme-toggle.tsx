"use client";

import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Moon, Sun } from "lucide-react";

const KEY = "theme";

/**
 * Runs in <head> before the first paint (no flash): the saved choice wins, otherwise the OS preference.
 * It also marks <html> with `js`, so lazy images may start transparent and fade in once loaded.
 * Kept as a plain string so it can be inlined with dangerouslySetInnerHTML.
 */
export const THEME_SCRIPT = `(function(){var h=document.documentElement;h.classList.add("js");try{var t=localStorage.getItem("${KEY}");var d=t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;h.classList.toggle("dark",d)}catch(e){}})()`;

/** Follows the `dark` class on <html> (set by THEME_SCRIPT and by the toggle). */
function subscribeTheme(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => mo.disconnect();
}
const isDark = () => document.documentElement.classList.contains("dark");

export function ThemeToggle() {
  const t = useTranslations("nav");
  const dark = useSyncExternalStore(subscribeTheme, isDark, () => false);

  const toggle = () => {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem(KEY, next ? "dark" : "light"); } catch { /* private mode */ }
  };

  const label = dark ? t("lightMode") : t("darkMode");
  return (
    <button type="button" onClick={toggle} className="icon-btn" aria-label={label} title={label}>
      {dark ? <Sun size={20} strokeWidth={1.5} aria-hidden /> : <Moon size={20} strokeWidth={1.5} aria-hidden />}
    </button>
  );
}
