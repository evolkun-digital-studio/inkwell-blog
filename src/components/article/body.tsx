"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Highlighter, MessageSquare } from "lucide-react";
import { sanitizeRichHtml } from "@/lib/sanitize-html";

/** Renders the article HTML and lets readers highlight passages (saved per visitor, "Top highlight" shown to everyone). */
export function ArticleBody({ html, postId, topHighlightCount }: { html: string; postId: string; topHighlightCount?: number }) {
  const t = useTranslations("article");
  const safeHtml = useMemo(() => sanitizeRichHtml(html), [html]);
  const ref = useRef<HTMLDivElement>(null);
  const [pop, setPop] = useState<{ x: number; y: number; text: string; range: Range } | null>(null);
  const [notePos, setNotePos] = useState<number | null>(null);

  useEffect(() => {
    const mark = ref.current?.querySelector("[data-top-highlight]") as HTMLElement | null;
    if (mark && ref.current) setNotePos(mark.offsetTop);
  }, [safeHtml]);

  useEffect(() => {
    const onUp = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !ref.current) return setPop(null);
      const range = sel.getRangeAt(0);
      if (!ref.current.contains(range.commonAncestorContainer)) return setPop(null);
      const text = sel.toString().trim();
      if (text.length < 3) return setPop(null);
      const rect = range.getBoundingClientRect();
      setPop({ x: rect.left + rect.width / 2, y: rect.top - 48, text, range: range.cloneRange() });
    };
    const onScroll = () => setPop(null);
    document.addEventListener("mouseup", onUp);
    document.addEventListener("touchend", onUp);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { document.removeEventListener("mouseup", onUp); document.removeEventListener("touchend", onUp); window.removeEventListener("scroll", onScroll); };
  }, []);

  const highlight = async () => {
    if (!pop) return;
    try {
      const mark = document.createElement("mark");
      mark.className = "hl";
      pop.range.surroundContents(mark);
    } catch { /* selection crosses elements — still saved */ }
    window.getSelection()?.removeAllRanges();
    const text = pop.text;
    setPop(null);
    await fetch(`/api/posts/${postId}/highlight`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
  };

  return (
    <div className="relative">
      <div ref={ref} data-article-body className="article-body" dangerouslySetInnerHTML={{ __html: safeHtml }} />
      {notePos !== null && (
        <div className="absolute -right-44 hidden w-36 items-center gap-1 text-[13px] text-ink-soft 2xl:flex" style={{ top: notePos }}>
          <MessageSquare size={14} strokeWidth={1.5} aria-hidden /> {topHighlightCount ?? 1} · {t("topHighlight")}
        </div>
      )}
      {pop && (
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={highlight}
          className="fixed z-30 flex h-10 -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-4 text-[14px] text-canvas"
          style={{ left: pop.x, top: Math.max(72, pop.y) }}>
          <Highlighter size={16} strokeWidth={1.5} aria-hidden /> {t("highlight")}
        </button>
      )}
    </div>
  );
}
