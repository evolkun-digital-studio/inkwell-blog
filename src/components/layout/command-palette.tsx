"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, CornerDownLeft, Loader2, Search } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type Result = { id: string; title: string; slug: string; coverImage: string | null; authorName: string; authorUsername: string; readingTime: number };
type Item = { kind: "post"; r: Result } | { kind: "all" };

/** ⌘K / Ctrl+K search: debounced instant results, arrow keys to move, Enter to open, Esc to close. */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("nav");
  const tf = useTranslations("feed");
  const locale = useLocale();
  const router = useRouter();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Result[]>([]);
  const [active, setActive] = useState(0);
  // the search term whose request has finished (results or error); anything else is still loading
  const [settled, setSettled] = useState("");
  const term = q.trim();
  const results = term ? found : [];
  const loading = !!term && settled !== term;

  // closing resets the palette for next time
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (!open) { setQ(""); setFound([]); setSettled(""); setActive(0); }
  }

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus();
    return () => { document.body.style.overflow = prev; prevFocus?.focus?.(); };
  }, [open]);

  useEffect(() => {
    if (!term) return;
    const ctrl = new AbortController();
    const id = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?${new URLSearchParams({ q: term, locale })}`, { signal: ctrl.signal });
        const d: { results?: Result[] } = await r.json();
        setFound(d.results ?? []);
        setActive(0);
      } catch { /* aborted or offline */ }
      if (!ctrl.signal.aborted) setSettled(term);
    }, 120);
    return () => { clearTimeout(id); ctrl.abort(); };
  }, [term, locale]);

  const items: Item[] = [...results.map((r) => ({ kind: "post" as const, r })), ...(q.trim() ? [{ kind: "all" as const }] : [])];

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  const go = (i: number) => {
    const it = items[i];
    if (!it) return;
    onClose();
    router.push(it.kind === "all" ? `/search?q=${encodeURIComponent(q.trim())}` : `/@${it.r.authorUsername}/${it.r.slug}`);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); onClose(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (items.length ? (a + 1) % items.length : 0)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (items.length ? (a - 1 + items.length) % items.length : 0)); }
    else if (e.key === "Enter") { e.preventDefault(); go(active); }
    else if (e.key === "Tab") e.preventDefault(); // focus stays in the search field; arrows move through the results
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-3 pt-[10vh] sm:px-4">
      <div className="absolute inset-0 bg-[#000]/30" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label={t("search")} onKeyDown={onKeyDown}
        className="relative w-full max-w-[600px] overflow-hidden rounded-tile border border-line bg-canvas">
        <div data-bare-row className="flex items-center gap-3 border-b border-line px-5">
          {loading ? <Loader2 size={20} strokeWidth={1.5} className="shrink-0 animate-spin text-ink-soft" aria-hidden /> : <Search size={20} strokeWidth={1.5} className="shrink-0 text-ink-soft" aria-hidden />}
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchPlaceholder")} aria-label={t("search")}
            role="combobox" aria-expanded={items.length > 0} aria-controls={listId} aria-activedescendant={items.length ? `${listId}-${active}` : undefined} aria-autocomplete="list"
            data-bare autoComplete="off" spellCheck={false}
            className="h-14 w-full border-0 bg-transparent text-[16px] text-ink shadow-none outline-none ring-0 placeholder:text-ink-soft focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0" />
          <kbd className="hidden shrink-0 rounded-md bg-surface px-1.5 py-0.5 text-[12px] text-ink-soft sm:block">Esc</kbd>
        </div>
        <ul ref={listRef} id={listId} role="listbox" aria-label={t("search")} className="max-h-[60vh] overflow-y-auto p-2">
          {items.map((it, i) => (
            <li key={it.kind === "post" ? it.r.id : "__all"} id={`${listId}-${i}`} data-index={i} role="option" aria-selected={i === active}
              onMouseMove={() => setActive(i)} onClick={() => go(i)}
              className={cn("flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5", i === active && "bg-surface")}>
              {it.kind === "post" ? (
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 text-[15px] text-ink [overflow-wrap:anywhere]">{it.r.title}</span>
                  <span className="block truncate text-[13px] text-ink-soft">{it.r.authorName} · {tf("minRead", { n: it.r.readingTime })}</span>
                </span>
              ) : (
                <span className="flex min-w-0 flex-1 items-center gap-2 text-[15px] text-ink [overflow-wrap:anywhere]">
                  <ArrowRight size={16} strokeWidth={1.5} className="shrink-0 text-ink-soft" aria-hidden /> {t("searchAll", { q: q.trim() })}
                </span>
              )}
              {i === active && <CornerDownLeft size={16} strokeWidth={1.5} className="shrink-0 text-ink-soft" aria-hidden />}
            </li>
          ))}
          {q.trim() && !loading && results.length === 0 && <li className="px-3 py-6 text-center text-[14px] text-ink-soft">{t("searchEmpty")}</li>}
          {!q.trim() && <li className="px-3 py-6 text-center text-[14px] text-ink-soft">{t("searchHint")}</li>}
        </ul>
      </div>
    </div>
  );
}
