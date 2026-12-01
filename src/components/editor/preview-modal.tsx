"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { Monitor, Smartphone, Tablet, X } from "lucide-react";
import { cn, stripHtml } from "@/lib/utils";
import { sanitizeRichHtml } from "@/lib/sanitize-html";
import type { Draft } from "./types";

const WIDTHS = { desktop: "100%", tablet: "768px", phone: "390px" } as const;

export function PreviewModal({ draft, html, onClose, categoryName }: { draft: Draft; html: string; onClose: () => void; categoryName: string | null }) {
  const [device, setDevice] = useState<keyof typeof WIDTHS>("desktop");
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const safeHtml = sanitizeRichHtml(html);
  const empty = !stripHtml(safeHtml);
  const date = draft.publishedAt ? new Date(draft.publishedAt) : new Date();

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-cream" role="dialog" aria-modal aria-label="Preview">
      <div className="relative flex h-[54px] items-center border-b border-black/[0.06] bg-white px-4">
        <p className="text-[17px]">Preview</p>
        <div className="absolute left-1/2 flex -translate-x-1/2 rounded-xl bg-black/[0.05] p-1 text-[15px]">
          {([["desktop", "Desktop", Monitor], ["tablet", "Tablet", Tablet], ["phone", "Phone", Smartphone]] as const).map(([k, l, Icon]) => (
            <button key={k} onClick={() => setDevice(k)} className={cn("flex items-center gap-2 rounded-lg px-4 py-1.5", device === k ? "bg-white text-ink ring-2 ring-[#4E6B44]" : "text-ink-soft")}>
              <Icon size={16} /> <span className="hidden sm:inline">{l}</span>
            </button>
          ))}
        </div>
        <button onClick={onClose} className="ml-auto text-ink-soft hover:text-ink" aria-label="Close preview"><X size={22} /></button>
      </div>
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto overflow-hidden rounded-2xl bg-white shadow-sm transition-all" style={{ width: WIDTHS[device], maxWidth: "100%" }}>
          <article className={cn("mx-auto px-6 py-12", device === "phone" ? "max-w-full" : "max-w-[680px]")}>
            {categoryName && <p className="eyebrow eyebrow-lines justify-center text-green">{categoryName}</p>}
            <h1 className={cn("mt-4 text-center font-light", device === "phone" ? "text-[36px] leading-[1.05]" : "text-[56px] leading-[1.05]")}>{draft.title || "Untitled article"}</h1>
            {draft.subtitle && <p className="mt-3 text-[20px] leading-7 text-ink-soft">{draft.subtitle}</p>}
            <p className="mt-6 text-[15px] text-ink-soft">{draft.byline || "—"} · {date.toLocaleDateString([], { dateStyle: "medium" })}</p>
            {draft.coverImage && <img src={draft.coverImage} alt={draft.coverAlt} className="mt-8 aspect-[3/2] w-full object-cover" />}
            {empty ? <p className="mt-10 text-[20px] text-ink-faint">Nothing to preview yet.</p>
              : <div className="article-body mt-10" dangerouslySetInnerHTML={{ __html: safeHtml }} />}
          </article>
        </div>
      </div>
    </div>
  );
}
