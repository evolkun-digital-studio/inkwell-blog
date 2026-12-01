"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Menu, Search, X } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { LanguageSwitcher } from "./language-switcher";
import { CommandPalette } from "./command-palette";
import { BackToTop } from "./back-to-top";
import { cn } from "@/lib/utils";

export const NAV_ITEMS = [
  { href: "/", key: "home" }, { href: "/news", key: "news" }, { href: "/blog", key: "blog" },
  { href: "/categories", key: "categories" }, { href: "/about", key: "about" }, { href: "/contact", key: "contact" },
] as const;

const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/") || (href === "/categories" && pathname.startsWith("/category/"));

/** Public site chrome: 64px navbar, full-screen mobile menu, ⌘K palette, footer (rendered on the server and passed in). */
export function Shell({ children, footer }: { children: React.ReactNode; footer: React.ReactNode }) {
  const t = useTranslations("nav");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const pathname = usePathname();

  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) { setMenuPath(pathname); setMobileOpen(false); }
  // ⌘K / Ctrl+K opens the search palette from anywhere; Esc closes the mobile menu
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setMobileOpen(false); setPaletteOpen((v) => !v); }
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // the full-screen menu owns the viewport while it is open
  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [mobileOpen]);

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only z-[90] rounded-full bg-ink px-4 py-2 text-canvas focus:not-sr-only focus:fixed focus:left-4 focus:top-4">{t("skipToContent")}</a>
      <Navbar mobileOpen={mobileOpen} onToggle={() => setMobileOpen((v) => !v)} onSearch={() => { setMobileOpen(false); setPaletteOpen(true); }} pathname={pathname} />
      <main id="main" className="flex-1" tabIndex={-1}>{children}</main>
      {footer}
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <BackToTop />
    </div>
  );
}

function Navbar({ mobileOpen, onToggle, onSearch, pathname }: { mobileOpen: boolean; onToggle: () => void; onSearch: () => void; pathname: string }) {
  const t = useTranslations("nav");
  const [scrolled, setScrolled] = useState(false);

  // a 1px line appears once the page has scrolled (the bar never shrinks or hides)
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        setScrolled((value) => {
          const next = window.scrollY > 4;
          return value === next ? value : next;
        });
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (frame) window.cancelAnimationFrame(frame); };
  }, []);

  return (
    <header className={cn("sticky top-0 z-40 border-b bg-canvas transition-[border-color] duration-150 ease-out", scrolled || mobileOpen ? "border-line" : "border-transparent")}>
      <div className="mx-auto grid h-16 max-w-page grid-cols-[1fr_auto] items-center gap-4 px-4 sm:px-6 lg:grid-cols-[1fr_auto_1fr] lg:px-8">
        <div className="flex items-center"><Logo /></div>

        <nav aria-label={t("main")} className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV_ITEMS.map(({ href, key }) => {
              const active = isActive(pathname, href);
              return (
                <li key={href}>
                  <Link href={href} aria-current={active ? "page" : undefined}
                    className={cn("flex h-10 items-center rounded-full px-3.5 text-[15px] transition-colors duration-150",
                      active ? "text-ink [font-weight:500]" : "text-ink-soft hover:text-ink")}>
                    {t(key)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center justify-end gap-0.5">
          <button type="button" onClick={onSearch} className="icon-btn" aria-label={t("searchShortcut")} title={t("searchShortcut")} aria-haspopup="dialog">
            <Search size={20} strokeWidth={1.5} aria-hidden />
          </button>
          <div className="hidden sm:block"><LanguageSwitcher /></div>
          <ThemeToggle />
          <Link href="/news" className="pill-primary pill-sm ml-2 hidden xl:inline-flex">{t("cta")}</Link>
          <button type="button" onClick={onToggle} className="icon-btn lg:hidden" aria-expanded={mobileOpen} aria-controls="mobile-menu"
            aria-label={mobileOpen ? t("closeMenu") : t("openMenu")}>
            {mobileOpen ? <X size={22} strokeWidth={1.5} aria-hidden /> : <Menu size={22} strokeWidth={1.5} aria-hidden />}
          </button>
        </div>
      </div>

      {/* mobile: full-screen menu with large links */}
      {mobileOpen && (
        <div id="mobile-menu" className="fixed inset-x-0 bottom-0 top-16 z-40 overflow-y-auto bg-canvas lg:hidden">
          <nav aria-label={t("main")} className="mx-auto flex min-h-full max-w-page flex-col px-4 pb-10 pt-6 sm:px-6">
            <ul>
              {NAV_ITEMS.map(({ href, key }) => {
                const active = isActive(pathname, href);
                return (
                  <li key={href}>
                    <Link href={href} aria-current={active ? "page" : undefined}
                      className={cn("flex min-h-14 items-center text-[32px] leading-tight tracking-[-0.025em]", active ? "text-ink [font-weight:500]" : "text-ink-soft hover:text-ink")}>
                      {t(key)}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-auto flex flex-col gap-6 pt-10">
              <LanguageSwitcher variant="list" />
              <Link href="/news" className="pill-primary w-full">{t("cta")}</Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
