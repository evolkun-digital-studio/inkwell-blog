"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import { Node, NodeViewWrapper, ReactNodeViewRenderer, mergeAttributes, type NodeViewProps } from "@tiptap/react";
import { AlertTriangle, Captions, Check, RefreshCw, Trash2, Type, X } from "lucide-react";
import { cn } from "@/lib/utils";

export const ALT_MAX = 150;

export type FigureImageOptions = {
  HTMLAttributes: Record<string, unknown>;
  /** Called with the node position when "Replace" is clicked (opens the image picker). */
  onReplace: ((pos: number) => void) | null;
};

const imgOf = (el: HTMLElement) => (el.tagName === "FIGURE" ? el.querySelector("img") : el);

/**
 * Block image with alt text and an optional caption.
 * Parses <figure><img><figcaption></figure> and bare <img>, and always renders a <figure>.
 */
export const FigureImage = Node.create<FigureImageOptions>({
  name: "image",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addOptions() {
    return { HTMLAttributes: {}, onReplace: null };
  },

  addAttributes() {
    return {
      src: { default: null, parseHTML: (el) => imgOf(el)?.getAttribute("src") ?? null, rendered: false },
      alt: { default: "", parseHTML: (el) => imgOf(el)?.getAttribute("alt") ?? "", rendered: false },
      title: { default: null, parseHTML: (el) => imgOf(el)?.getAttribute("title") ?? null, rendered: false },
      caption: { default: "", parseHTML: (el) => (el.tagName === "FIGURE" ? el.querySelector("figcaption")?.textContent?.trim() ?? "" : ""), rendered: false },
    };
  },

  parseHTML() {
    return [
      { tag: "figure", priority: 60, getAttrs: (el) => ((el as HTMLElement).querySelector("img[src]") ? null : false) },
      { tag: "img[src]" },
    ];
  },

  renderHTML({ node }) {
    const { src, alt, title, caption } = node.attrs as { src: string; alt: string; title: string | null; caption: string };
    const img = ["img", mergeAttributes(this.options.HTMLAttributes, { src, alt: alt ?? "", ...(title ? { title } : {}), loading: "lazy" })] as const;
    return caption ? ["figure", {}, img, ["figcaption", {}, caption]] : ["figure", {}, img];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageNodeView);
  },
});

type Panel = null | "alt" | "caption";

function ImageNodeView({ node, updateAttributes, deleteNode, selected, getPos, extension, editor }: NodeViewProps) {
  const { src, alt, caption } = node.attrs as { src: string; alt: string; caption: string };
  const [panel, setPanel] = useState<Panel>(null);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const missing = !alt?.trim();
  const show = (selected || panel) && editor.isEditable;

  useEffect(() => { if (panel) setTimeout(() => inputRef.current?.focus(), 0); }, [panel]);

  const open = (p: Exclude<Panel, null>) => { setDraft(p === "alt" ? alt ?? "" : caption ?? ""); setPanel(p); };
  const save = () => {
    if (panel === "alt") updateAttributes({ alt: draft.trim().slice(0, ALT_MAX) });
    if (panel === "caption") updateAttributes({ caption: draft.trim().slice(0, 300) });
    setPanel(null);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); save(); }
    if (e.key === "Escape") { e.preventDefault(); setPanel(null); }
  };
  const replace = () => {
    const pos = typeof getPos === "function" ? getPos() : undefined;
    if (typeof pos === "number") (extension.options as FigureImageOptions).onReplace?.(pos);
  };
  const btn = "flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] text-ink hover:bg-ink/[0.06]";

  return (
    <NodeViewWrapper as="figure" className="relative my-8" data-image-node data-alt-missing={missing || undefined}>
      <div className={cn("relative rounded-img", selected && "outline outline-[3px] outline-offset-2 outline-amber")}>
        <img src={src} alt={alt ?? ""} className="mx-auto w-full rounded-img" draggable={false} data-drag-handle />
        {missing && (
          <button type="button" onClick={() => open("alt")} contentEditable={false}
            className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-amber px-2.5 py-1 text-[12px] text-[#2F3A2C] shadow">
            <AlertTriangle size={13} aria-hidden /> Alt missing
          </button>
        )}
      </div>
      {caption && <figcaption className="mt-3 text-center font-sans text-sm text-ink-soft">{caption}</figcaption>}

      {show && (
        <div contentEditable={false} className="absolute left-1/2 top-3 z-20 -translate-x-1/2">
          <div role="toolbar" aria-label="Image" className="flex items-center gap-0.5 rounded-xl border border-line bg-paper p-1 shadow-[0_10px_30px_-12px_rgba(47,58,44,.5)]">
            <button type="button" className={cn(btn, panel === "alt" && "bg-green-tint text-green", missing && "text-[#8A5A14]")} onClick={() => (panel === "alt" ? setPanel(null) : open("alt"))}>
              <Type size={15} aria-hidden /> Alt text
            </button>
            <button type="button" className={cn(btn, panel === "caption" && "bg-green-tint text-green")} onClick={() => (panel === "caption" ? setPanel(null) : open("caption"))}>
              <Captions size={15} aria-hidden /> Caption
            </button>
            <button type="button" className={btn} onClick={replace}><RefreshCw size={15} aria-hidden /> Replace</button>
            <button type="button" className={cn(btn, "text-[#B42318] hover:bg-[#FDECEC]")} onClick={() => deleteNode()} aria-label="Delete image"><Trash2 size={15} aria-hidden /></button>
          </div>
          {panel && (
            <div className="mt-2 w-[min(360px,80vw)] rounded-xl border border-line bg-paper p-3 shadow-[0_14px_34px_-14px_rgba(47,58,44,.55)]">
              <div className="mb-1.5 flex items-center justify-between text-[13px]">
                <label htmlFor="img-panel" className="text-ink">{panel === "alt" ? "Alt text" : "Caption"}</label>
                {panel === "alt" && <span className={cn("tabular-nums", draft.length > ALT_MAX - 10 ? "text-[#8A5A14]" : "text-ink-soft")}>{draft.length}/{ALT_MAX}</span>}
              </div>
              {panel === "alt" ? (
                <textarea id="img-panel" ref={inputRef} rows={3} maxLength={ALT_MAX} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKey}
                  placeholder="Describe what's in the image" className="w-full resize-none rounded-lg border border-line bg-white px-3 py-2 text-[14px] outline-none focus:border-green" />
              ) : (
                <input id="img-panel" ref={inputRef} maxLength={300} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKey}
                  placeholder="Shown under the image" className="w-full rounded-lg border border-line bg-white px-3 py-2 text-[14px] outline-none focus:border-green" />
              )}
              {panel === "alt" && <p className="mt-1.5 text-[12px] text-ink-soft">Describe the image for screen readers and search engines. Enter saves.</p>}
              <div className="mt-2 flex justify-end gap-1.5">
                <button type="button" onClick={() => setPanel(null)} className="flex h-8 items-center gap-1 rounded-full px-3 text-[13px] text-ink-soft hover:bg-ink/[0.06]"><X size={14} aria-hidden /> Cancel</button>
                <button type="button" onClick={save} className="flex h-8 items-center gap-1 rounded-full bg-green px-3 text-[13px] text-cream hover:bg-green-dark"><Check size={14} aria-hidden /> Save</button>
              </div>
            </div>
          )}
        </div>
      )}
    </NodeViewWrapper>
  );
}

/** Images (by document position) whose alt text is empty — used by the SEO checklist and the publish check. */
export function imagesMissingAlt(doc: import("@tiptap/pm/model").Node) {
  const out: { pos: number; src: string; index: number }[] = [];
  let index = 0;
  doc.descendants((n, pos) => {
    if (n.type.name === "image") {
      index++;
      if (!String(n.attrs.alt ?? "").trim()) out.push({ pos, src: n.attrs.src, index });
    }
  });
  return out;
}
