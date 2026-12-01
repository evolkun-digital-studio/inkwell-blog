"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ImagePlus, Link2, Loader2, Search, Sparkles, Upload, Wand2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { ALT_MAX } from "./figure-image";
import type { PickedImage } from "./types";

type Stock = {
  id: string; source: string; thumb: string; full: string; width: number; height: number; author: string;
  authorUrl?: string; pageUrl?: string; alt?: string; downloadLocation?: string;
};
export type PickerMode = "inline" | "cover" | "replace";
export type PickerTab = "stock" | "ai" | "upload" | "link";
type Target = "inline" | "cover" | "replace";
type OnPick = (img: PickedImage, target: Target) => void;

const SOURCE_NAME: Record<string, string> = { unsplash: "Unsplash", pexels: "Pexels", pixabay: "Pixabay", demo: "Demo" };
const COLORS = ["", "black_and_white", "black", "white", "yellow", "orange", "red", "purple", "green", "blue"];
const SWATCH: Record<string, string> = { black_and_white: "linear-gradient(90deg,#000 50%,#fff 50%)", black: "#111", white: "#fff", yellow: "#FACC15", orange: "#F97316", red: "#EF4444", purple: "#A855F7", green: "#22C55E", blue: "#3B82F6" };
const STYLES = ["photo", "illustration", "flat", "3d", "watercolor", "minimal"] as const;
const STYLE_LABEL: Record<string, string> = { photo: "Photorealistic", illustration: "Illustration", flat: "Flat", "3d": "3D", watercolor: "Watercolor", minimal: "Minimal" };

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const cleanAlt = (s: string | undefined | null) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, ALT_MAX);
const chip = (on: boolean) => cn("rounded-full border px-3 py-1", on ? "border-green bg-green text-cream" : "border-line text-ink-soft hover:border-green");

export function ImagePicker({ mode, onClose, onPick, defaultQuery, article, initialTab = "stock" }: {
  mode: PickerMode; onClose: () => void; onPick: OnPick;
  defaultQuery: string; article: { title: string; subtitle: string; locale: string }; initialTab?: PickerTab;
}) {
  const t = useTranslations("images");
  const [tab, setTab] = useState<PickerTab>(initialTab);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#1d1830]/45 sm:items-center sm:p-6" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal aria-label={t("title")}
        className="flex h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-card bg-paper shadow-2xl sm:h-[86vh] sm:rounded-card">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-[26px] leading-none">{t("title")}</h2>
          <button onClick={onClose} aria-label="Close" className="tap -mr-2 text-ink-soft hover:text-ink"><X size={22} /></button>
        </div>
        <div className="flex gap-5 overflow-x-auto border-b border-line px-5 text-sm no-scrollbar" role="tablist">
          {([["stock", t("stock"), Search], ["ai", t("generate"), Sparkles], ["upload", t("upload"), Upload], ["link", t("linkTab"), Link2]] as const).map(([k, label, Icon]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={cn("-mb-px flex shrink-0 items-center gap-2 border-b-2 py-3", tab === k ? "border-green text-green" : "border-transparent text-ink-soft hover:text-ink")}>
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {tab === "stock" && <StockTab defaultQuery={defaultQuery} mode={mode} onPick={onPick} />}
          {tab === "ai" && <AITab mode={mode} onPick={onPick} article={article} />}
          {tab === "upload" && <UploadTab mode={mode} onPick={onPick} />}
          {tab === "link" && <LinkTab mode={mode} onPick={onPick} />}
        </div>
      </div>
    </div>
  );
}

/** Alt text (required, with counter) and an optional caption for inline images. */
function AltFields({ alt, setAlt, caption, setCaption, mode }: { alt: string; setAlt: (v: string) => void; caption: string; setCaption: (v: string) => void; mode: PickerMode }) {
  const t = useTranslations("images");
  const empty = !alt.trim();
  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="pick-alt" className="mb-1.5 flex items-center justify-between text-[14px]">
          <span>{t("alt")} <span className="text-[#B42318]" aria-hidden>*</span></span>
          <span className={cn("tabular-nums text-[12px]", alt.length > ALT_MAX - 10 ? "text-[#8A5A14]" : "text-ink-soft")}>{alt.length}/{ALT_MAX}</span>
        </label>
        <textarea id="pick-alt" rows={2} value={alt} maxLength={ALT_MAX} onChange={(e) => setAlt(e.target.value)} aria-invalid={empty} aria-describedby="pick-alt-help"
          className={cn("w-full resize-none rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-green", empty ? "border-amber" : "border-line")} />
        <p id="pick-alt-help" className={cn("mt-1 text-[12px]", empty ? "text-[#8A5A14]" : "text-ink-soft")}>{empty ? t("altRequired") : t("altHelp")}</p>
      </div>
      {mode !== "cover" && (
        <div>
          <label htmlFor="pick-caption" className="mb-1.5 block text-[14px]">{t("caption")}</label>
          <input id="pick-caption" value={caption} maxLength={300} onChange={(e) => setCaption(e.target.value)} className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none focus:border-green" />
        </div>
      )}
    </div>
  );
}

function PickActions({ mode, onUse, disabled }: { mode: PickerMode; onUse: (target: Target) => void; disabled?: boolean }) {
  const t = useTranslations("images");
  const base = "rounded-full px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40";
  if (mode === "replace") return <button disabled={disabled} onClick={() => onUse("replace")} className={cn(base, "bg-green text-cream hover:bg-green-dark")}>Replace image</button>;
  return (
    <div className="flex flex-wrap gap-2">
      {mode === "inline" && <button disabled={disabled} onClick={() => onUse("inline")} className={cn(base, "bg-green text-cream hover:bg-green-dark")}>{t("insertInline")}</button>}
      <button disabled={disabled} onClick={() => onUse("cover")} className={cn(base, mode === "cover" ? "bg-green text-cream hover:bg-green-dark" : "border border-green text-green")}>{t("setAsCover")}</button>
    </div>
  );
}

/* ---------- Stock photos (Unsplash + Pexels + Pixabay) ---------- */
function StockTab({ defaultQuery, mode, onPick }: { defaultQuery: string; mode: PickerMode; onPick: OnPick }) {
  const t = useTranslations("images");
  const [q, setQ] = useState(defaultQuery || "");
  const [source, setSource] = useState("all");
  const [orientation, setOrientation] = useState("any");
  const [color, setColor] = useState("");
  const [sel, setSel] = useState<Stock | null>(null);
  const [alt, setAlt] = useState("");
  const [caption, setCaption] = useState("");
  // The query runs when the form is submitted; filter changes re-run it. `run` makes a repeated submit search again.
  const [submitted, setSubmitted] = useState({ q: defaultQuery || "", run: 0 });
  const request = new URLSearchParams({ q: submitted.q || "nature", source, orientation, color }).toString() + `#${submitted.run}`;
  const [response, setResponse] = useState<{ request: string; results: Stock[]; demo: boolean } | null>(null);
  const results = response?.results ?? [];
  const demo = response?.demo ?? false;
  const loading = response?.request !== request;
  const search = () => setSubmitted((s) => ({ q, run: s.run + 1 }));
  // changing a filter searches for what is in the box now (as before)
  const keepQuery = () => setSubmitted((s) => (s.q === q ? s : { ...s, q }));

  // a new search clears the selected photo
  const [lastRequest, setLastRequest] = useState(request);
  if (lastRequest !== request) { setLastRequest(request); setSel(null); }

  useEffect(() => {
    let live = true;
    fetch(`/api/images/stock?${request.split("#")[0]}`)
      .then((r) => r.json())
      .then((d) => { if (live) setResponse({ request, results: d.results ?? [], demo: !!d.demo }); })
      .catch(() => { if (live) setResponse({ request, results: [], demo: false }); });
    return () => { live = false; };
  }, [request]);

  // prefill the alt text from the photo's own description (editable)
  const choose = (r: Stock) => { setSel(r); setAlt(cleanAlt(r.alt) || cleanAlt(q)); };

  const use = async (target: Target) => {
    if (!sel || !alt.trim()) return;
    const srcName = SOURCE_NAME[sel.source];
    const creditHtml = sel.source === "demo" ? undefined
      : `Photo by <a href="${escapeHtml(sel.authorUrl ?? "#")}" target="_blank" rel="noopener">${escapeHtml(sel.author)}</a> on <a href="${escapeHtml(sel.pageUrl ?? "#")}" target="_blank" rel="noopener">${srcName}</a>`;
    fetch("/api/images/stock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: sel.full, source: sel.source, attribution: creditHtml, alt: alt.trim(), downloadLocation: sel.downloadLocation }) });
    onPick({ url: sel.full, alt: alt.trim(), caption: caption.trim(), creditHtml }, target);
  };

  return (
    <div className="p-5">
      <form onSubmit={(e) => { e.preventDefault(); search(); }} className="flex gap-2">
        <div className="flex flex-1 items-center gap-2 rounded-full border border-line bg-white px-4">
          <Search size={16} className="text-ink-soft" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchPh")} aria-label={t("searchPh")} className="h-10 w-full bg-transparent text-sm outline-none" />
        </div>
        <button className="rounded-full bg-green px-5 text-sm text-cream" aria-label="Search">{loading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}</button>
      </form>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        {["all", "unsplash", "pexels", "pixabay"].map((s) => (
          <button key={s} onClick={() => { setSource(s); keepQuery(); }} className={chip(source === s)}>{s === "all" ? t("all") : SOURCE_NAME[s]}</button>
        ))}
        <span className="mx-1 h-4 w-px bg-line" />
        <select value={orientation} onChange={(e) => { setOrientation(e.target.value); keepQuery(); }} className="rounded-full border border-line bg-white px-2 py-1 text-ink-soft" aria-label={t("orientation")}>
          {["any", "landscape", "portrait", "square"].map((o) => <option key={o} value={o}>{t(o as "any")}</option>)}
        </select>
        <span className="ml-1 flex items-center gap-1" aria-label={t("color")}>
          {COLORS.map((c) => (
            <button key={c || "none"} onClick={() => { setColor(c); keepQuery(); }} title={c || t("any")} aria-label={c || t("any")}
              className={cn("h-5 w-5 rounded-full border", color === c ? "ring-2 ring-green ring-offset-1" : "border-line")}
              style={{ background: c ? SWATCH[c] : "repeating-linear-gradient(45deg,#fff 0 3px,#ddd 3px 6px)" }} />
          ))}
        </span>
      </div>
      {demo && <p className="mt-3 rounded-xl bg-amber-soft px-3 py-2 text-xs text-[#6B4A12]">{t("noKeys")}</p>}

      {sel && (
        <div className="sticky top-0 z-10 mt-4 grid gap-4 rounded-card border border-line bg-paper p-4 shadow-sm sm:grid-cols-[160px_1fr]">
          <div>
            <img src={sel.thumb} alt="" className="aspect-[4/3] w-full rounded-img object-cover" />
            <p className="mt-2 text-xs text-ink-soft">{sel.source !== "demo" ? t("by", { name: sel.author, source: SOURCE_NAME[sel.source] }) : "Demo image"}</p>
          </div>
          <div className="space-y-3">
            <AltFields alt={alt} setAlt={setAlt} caption={caption} setCaption={setCaption} mode={mode} />
            <PickActions mode={mode} onUse={use} disabled={!alt.trim()} />
          </div>
        </div>
      )}

      {loading && !results.length ? (
        <div className="mt-5 columns-2 gap-3 sm:columns-3">{Array.from({ length: 9 }, (_, i) => <div key={i} className="skeleton mb-3 w-full" style={{ height: 120 + (i % 3) * 50 }} />)}</div>
      ) : results.length === 0 ? (
        <p className="py-14 text-center text-sm text-ink-soft">{t("noResults")}</p>
      ) : (
        <div className="mt-5 columns-2 gap-3 sm:columns-3">
          {results.map((r) => (
            <button key={r.id} onClick={() => choose(r)} aria-pressed={sel?.id === r.id} className={cn("group relative mb-3 block w-full overflow-hidden rounded-img", sel?.id === r.id && "ring-[3px] ring-green")}>
              <img src={r.thumb} alt={r.alt ?? ""} loading="lazy" className="w-full" style={{ aspectRatio: `${r.width}/${r.height}` }} />
              <span className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#000]/60 to-transparent px-2 pb-1.5 pt-6 text-left text-[11px] text-[#fff] opacity-0 transition group-hover:opacity-100">
                {r.author} · {SOURCE_NAME[r.source]}
              </span>
              {sel?.id === r.id && <span className="absolute right-2 top-2 rounded-full bg-green p-1 text-cream"><Check size={14} /></span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- AI image generation ---------- */
function AITab({ mode, onPick, article }: { mode: PickerMode; onPick: OnPick; article: { title: string; subtitle: string; locale: string } }) {
  const t = useTranslations("images");
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState<(typeof STYLES)[number]>("photo");
  const [aspect, setAspect] = useState<"16:9" | "1:1" | "4:5">("16:9");
  const [images, setImages] = useState<string[]>([]);
  const [alt, setAlt] = useState("");
  const [caption, setCaption] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(false);
  const [err, setErr] = useState("");

  const generate = async (p = prompt) => {
    if (p.trim().length < 3) return;
    setBusy(true); setErr(""); setSel(null);
    const r = await fetch("/api/images/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: p, style, aspect, n: 4, language: article.locale }) });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) { setErr(d.error); return; }
    setImages(d.images); setAlt(cleanAlt(d.alt)); setDemo(!!d.demo);
  };
  const fromArticle = () => {
    const p = `Editorial cover image for an article titled "${article.title || "Untitled"}"${article.subtitle ? ` — ${article.subtitle.replace(/[.\s]+$/, "")}` : ""}. Visual metaphor, no text.`;
    setPrompt(p); setAspect("16:9"); generate(p);
  };

  return (
    <div className="grid gap-6 p-5 md:grid-cols-[300px_1fr]">
      <div className="space-y-4">
        <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={5} placeholder={t("promptPh")} aria-label={t("promptPh")}
          className="w-full rounded-xl border border-line bg-white p-3 text-sm outline-none focus:border-green" />
        <div>
          <p className="mb-2 text-xs uppercase tracking-[0.18em] text-ink-soft">{t("style")}</p>
          <div className="flex flex-wrap gap-2 text-xs">{STYLES.map((s) => <button key={s} onClick={() => setStyle(s)} className={chip(style === s)}>{STYLE_LABEL[s]}</button>)}</div>
        </div>
        <div>
          <p className="mb-2 text-xs uppercase tracking-[0.18em] text-ink-soft">{t("aspect")}</p>
          <div className="flex gap-2 text-xs">{(["16:9", "1:1", "4:5"] as const).map((a) => <button key={a} onClick={() => setAspect(a)} className={chip(aspect === a)}>{a}</button>)}</div>
        </div>
        <button onClick={() => generate()} disabled={busy || prompt.trim().length < 3} className="flex w-full items-center justify-center gap-2 rounded-full bg-green py-2.5 text-sm text-cream disabled:opacity-40">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />} {busy ? t("generatingImg") : t("generateBtn")}
        </button>
        <button onClick={fromArticle} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-full border border-green py-2.5 text-sm text-green disabled:opacity-40">
          <ImagePlus size={16} /> {t("fromArticle")}
        </button>
        {demo && <p className="rounded-xl bg-amber-soft px-3 py-2 text-xs text-[#6B4A12]">{t("demoImg")}</p>}
        {err && <p className="text-sm text-[#B42318]">{err}</p>}
      </div>
      <div>
        {busy ? (
          <div className="grid grid-cols-2 gap-3">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton aspect-[3/2]" />)}</div>
        ) : images.length ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              {images.map((src) => (
                <button key={src} onClick={() => setSel(src)} aria-pressed={sel === src} className={cn("relative overflow-hidden rounded-img", sel === src && "ring-[3px] ring-green")}>
                  <img src={src} alt={alt} className="w-full" />
                  {sel === src && <span className="absolute right-2 top-2 rounded-full bg-green p-1 text-cream"><Check size={14} /></span>}
                </button>
              ))}
            </div>
            {sel && (
              <div className="mt-4 space-y-3">
                <AltFields alt={alt} setAlt={setAlt} caption={caption} setCaption={setCaption} mode={mode} />
                <PickActions mode={mode} disabled={!alt.trim()} onUse={(target) => onPick({ url: sel, alt: alt.trim(), caption: caption.trim() }, target)} />
              </div>
            )}
          </>
        ) : (
          <div className="flex h-full min-h-[240px] items-center justify-center rounded-card border border-dashed border-line text-sm text-ink-soft"><Sparkles size={18} className="mr-2" /> {t("generate")}</div>
        )}
      </div>
    </div>
  );
}

/* ---------- Upload ---------- */
function UploadTab({ mode, onPick }: { mode: PickerMode; onPick: OnPick }) {
  const t = useTranslations("images");
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [alt, setAlt] = useState("");
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const upload = async (file: File) => {
    setBusy(true); setErr("");
    const fd = new FormData(); fd.append("file", file);
    try {
      const r = await fetch("/api/images/upload", { method: "POST", body: fd });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) setErr(d.error || "Image upload failed. Please try again.");
      else { setUrl(d.url); setAlt(cleanAlt(file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "))); }
    } catch {
      setErr("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-5">
      <button onClick={() => input.current?.click()} className="flex h-56 w-full flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed border-line text-sm text-ink-soft hover:border-green"
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) upload(f); }}>
        {busy ? <Loader2 className="animate-spin" /> : <Upload />} {t("uploadHint")}
      </button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      {err && <p className="mt-3 text-sm text-[#B42318]">{err}</p>}
      {url && (
        <div className="mt-5 grid gap-4 sm:grid-cols-[220px_1fr]">
          <img src={url} alt={alt} className="max-h-72 w-full rounded-img object-cover" />
          <div className="space-y-3">
            <AltFields alt={alt} setAlt={setAlt} caption={caption} setCaption={setCaption} mode={mode} />
            <PickActions mode={mode} disabled={!alt.trim()} onUse={(target) => {
              // keep the media library's alt in sync with what was typed here
              fetch("/api/admin/media", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url, alt: alt.trim() }) }).catch(() => {});
              onPick({ url, alt: alt.trim(), caption: caption.trim() }, target);
            }} />
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Image from a link ---------- */
function LinkTab({ mode, onPick }: { mode: PickerMode; onPick: OnPick }) {
  const t = useTranslations("images");
  const [value, setValue] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const [alt, setAlt] = useState("");
  const [caption, setCaption] = useState("");
  const [err, setErr] = useState("");

  const preview = () => {
    if (!/^https:\/\/\S+$/i.test(value.trim())) { setErr(t("badUrl")); setUrl(null); return; }
    setErr(""); setUrl(value.trim());
  };
  const use = (target: Target) => {
    if (!url || !alt.trim()) return;
    fetch("/api/admin/media", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url, source: "link", alt: alt.trim() }) }).catch(() => {});
    onPick({ url, alt: alt.trim(), caption: caption.trim() }, target);
  };

  return (
    <div className="space-y-5 p-5">
      <form onSubmit={(e) => { e.preventDefault(); preview(); }} className="flex gap-2">
        <label htmlFor="pick-url" className="sr-only">{t("imageUrl")}</label>
        <input id="pick-url" value={value} onChange={(e) => setValue(e.target.value)} placeholder={t("imageUrlPh")} inputMode="url"
          className="h-11 min-w-0 flex-1 rounded-full border border-line bg-white px-4 text-sm outline-none focus:border-green" />
        <button className="rounded-full bg-green px-5 text-sm text-cream">{t("loadPreview")}</button>
      </form>
      {err && <p className="text-sm text-[#B42318]" role="alert">{err}</p>}
      {url && (
        <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
          <img src={url} alt={alt} className="max-h-72 w-full rounded-img bg-surface object-cover" onError={() => setErr(t("badUrl"))} />
          <div className="space-y-3">
            <AltFields alt={alt} setAlt={setAlt} caption={caption} setCaption={setCaption} mode={mode} />
            <PickActions mode={mode} onUse={use} disabled={!alt.trim()} />
          </div>
        </div>
      )}
    </div>
  );
}
