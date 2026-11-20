"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Copy, ExternalLink, FileText, Loader2, Trash2, Upload, X } from "lucide-react";
import { ALT_MAX } from "@/components/editor/figure-image";
import { cn } from "@/lib/utils";
import { LocalTime } from "./bits";
import { Card } from "./shell";

export type MediaItem = { id: string; url: string; source: string; alt: string | null; caption: string | null; attribution: string | null; createdAt: string };
type Usage = { id: string; title: string; status: string; locale: string; asCover: boolean };

const SOURCE: Record<string, string> = { ai: "AI generated", upload: "Upload", link: "Link", unsplash: "Unsplash", pexels: "Pexels", pixabay: "Pixabay", demo: "Demo" };
const input = "w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[15px] outline-none placeholder:text-ink-faint focus:border-green";

export function MediaGrid({ items }: { items: MediaItem[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<MediaItem | null>(null);

  const upload = async (files: FileList) => {
    setBusy(true);
    for (const f of Array.from(files)) {
      const fd = new FormData(); fd.append("file", f);
      await fetch("/api/images/upload", { method: "POST", body: fd });
    }
    setBusy(false); router.refresh();
  };
  const sources = ["all", "missing-alt", ...new Set(items.map((i) => i.source))];
  const shown = filter === "all" ? items : filter === "missing-alt" ? items.filter((i) => !i.alt?.trim()) : items.filter((i) => i.source === filter);
  const missing = items.filter((i) => !i.alt?.trim()).length;

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-center gap-2">
        {sources.map((s) => (
          <button key={s} onClick={() => setFilter(s)} aria-pressed={filter === s}
            className={cn("rounded-full px-3.5 py-1.5 text-sm", filter === s ? "bg-green text-cream" : "bg-white text-ink-soft hover:text-ink")}>
            {s === "all" ? "All" : s === "missing-alt" ? `Alt missing (${missing})` : SOURCE[s] ?? s}
          </button>
        ))}
        <button onClick={() => input.current?.click()} className="ml-auto flex items-center gap-2 rounded-full bg-green px-4 py-2 text-sm text-cream hover:bg-green-dark">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />} Upload images
        </button>
        <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => e.target.files && upload(e.target.files)} />
      </div>
      {shown.length === 0 ? (
        <Card className="mt-6 p-16 text-center text-ink-soft">No images here. Upload, pick stock photos or generate images from the editor — they all land in the library.</Card>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {shown.map((m) => (
            <button key={m.id} onClick={() => setSelected(m)} aria-label={`Edit details of ${m.alt || "image without alt text"}`}
              className={cn("group overflow-hidden rounded-2xl border bg-white text-left transition-shadow hover:shadow-md", selected?.id === m.id ? "border-green ring-2 ring-green" : "border-line")}>
              <span className="relative block">
                <img src={m.url} alt={m.alt ?? ""} loading="lazy" className="aspect-[4/3] w-full bg-surface object-cover" />
                {!m.alt?.trim() && <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-amber px-2 py-0.5 text-[11px] text-[#2F3A2C]"><AlertTriangle size={11} /> Alt missing</span>}
              </span>
              <span className="block p-3">
                <span className="block truncate text-[13px]">{m.alt || <span className="text-ink-soft">No alt text</span>}</span>
                <span className="block text-[12px] text-ink-soft">{SOURCE[m.source] ?? m.source}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {selected && <MediaPanel key={selected.id} item={selected} onClose={() => setSelected(null)} onChanged={() => router.refresh()} />}
    </div>
  );
}

function MediaPanel({ item, onClose, onChanged }: { item: MediaItem; onClose: () => void; onChanged: () => void }) {
  const [alt, setAlt] = useState(item.alt ?? "");
  const [caption, setCaption] = useState(item.caption ?? "");
  const [credit, setCredit] = useState(item.attribution ?? "");
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [usage, setUsage] = useState<Usage[] | null>(null);
  const [busy, setBusy] = useState<"" | "save" | "apply" | "delete">("");
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState("");
  const [savedAlt, setSavedAlt] = useState(item.alt ?? "");

  useEffect(() => {
    fetch(`/api/admin/media?url=${encodeURIComponent(item.url)}`).then((r) => r.json()).then((d) => setUsage(d.usage ?? [])).catch(() => setUsage([]));
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [item.url, onClose]);

  const patch = async (applyToPosts: boolean) => {
    setBusy(applyToPosts ? "apply" : "save"); setMsg("");
    const r = await fetch("/api/admin/media", { method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, alt: alt.trim(), caption: caption.trim() || null, attribution: credit.trim() || null, applyToPosts }) });
    const d = await r.json().catch(() => ({}));
    setBusy("");
    if (!r.ok) { setMsg(d.error ?? "Couldn't save"); return; }
    setSavedAlt(alt.trim());
    setMsg(applyToPosts ? `Alt text updated in ${d.updatedPosts} article${d.updatedPosts === 1 ? "" : "s"}` : "Saved to the media library");
    onChanged();
  };
  const del = async () => {
    if (!window.confirm("Remove this image from the library? Articles already using it keep their copy of the link.")) return;
    setBusy("delete");
    await fetch("/api/admin/media", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.id }) });
    onChanged(); onClose();
  };
  const copy = async () => {
    await navigator.clipboard.writeText(item.url.startsWith("/") ? window.location.origin + item.url : item.url);
    setCopied(true); setTimeout(() => setCopied(false), 1500);
  };
  const articles = usage?.length ?? 0;
  const altChangedSinceSave = alt.trim() !== savedAlt;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#1d1830]/30" onClick={onClose}>
      <aside onClick={(e) => e.stopPropagation()} role="dialog" aria-modal aria-label="Image details" className="flex h-full w-full max-w-[460px] flex-col bg-paper shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-[26px] leading-none">Image details</h2>
          <button onClick={onClose} className="tap -mr-2 text-ink-soft" aria-label="Close"><X size={22} /></button>
        </div>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <img src={item.url} alt={alt} onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} className="max-h-72 w-full rounded-xl bg-surface object-contain" />

          <div>
            <label htmlFor="m-alt" className="mb-1.5 flex justify-between text-[15px]">Alt text <span className={cn("text-sm tabular-nums", alt.length > ALT_MAX - 10 ? "text-[#8A5A14]" : "text-ink-soft")}>{alt.length}/{ALT_MAX}</span></label>
            <textarea id="m-alt" rows={3} maxLength={ALT_MAX} value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="Describe what's in the image" className={cn(input, "resize-none", !alt.trim() && "border-amber")} />
          </div>
          <label className="block"><span className="mb-1.5 block text-[15px]">Caption</span>
            <input value={caption} maxLength={300} onChange={(e) => setCaption(e.target.value)} className={input} /></label>
          <label className="block"><span className="mb-1.5 block text-[15px]">Credit</span>
            <input value={credit} maxLength={800} onChange={(e) => setCredit(e.target.value)} placeholder="Photo by …" className={input} />
            <span className="mt-1 block text-[13px] text-ink-soft">Stock credits keep their links to the photographer.</span></label>

          <div className="flex flex-wrap gap-2">
            <button onClick={() => patch(false)} disabled={!!busy} className="flex items-center gap-2 rounded-full bg-green px-5 py-2 text-[15px] text-cream hover:bg-green-dark disabled:opacity-60">
              {busy === "save" && <Loader2 size={15} className="animate-spin" />} Save
            </button>
            {articles > 0 && alt.trim() && (
              <button onClick={() => patch(true)} disabled={!!busy} className="flex items-center gap-2 rounded-full border border-green px-4 py-2 text-[15px] text-green hover:bg-green-tint disabled:opacity-60">
                {busy === "apply" && <Loader2 size={15} className="animate-spin" />} Also update in {articles} article{articles === 1 ? "" : "s"}
              </button>
            )}
          </div>
          {altChangedSinceSave && articles > 0 && <p className="text-[13px] text-ink-soft">Saving changes the library only. Use “Also update in {articles} article{articles === 1 ? "" : "s"}” to replace the alt text where the image is already used.</p>}
          {msg && <p className="rounded-xl bg-green-tint px-3 py-2 text-sm text-green-dark" role="status">{msg}</p>}

          <section className="rounded-xl border border-line bg-white p-4">
            <h3 className="text-[15px]">File info</h3>
            <dl className="mt-2 grid grid-cols-[90px_1fr] gap-y-1.5 text-[14px]">
              <dt className="text-ink-soft">Source</dt><dd>{SOURCE[item.source] ?? item.source}</dd>
              <dt className="text-ink-soft">Size</dt><dd>{size ? `${size.w} × ${size.h}px` : "—"}</dd>
              <dt className="text-ink-soft">Added</dt><dd><LocalTime date={item.createdAt} withTime /></dd>
              <dt className="text-ink-soft">URL</dt><dd className="break-all text-[13px] text-ink-soft">{item.url}</dd>
            </dl>
            <div className="mt-3 flex gap-2">
              <button onClick={copy} className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm hover:border-green">{copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy URL"}</button>
              <a href={item.url} target="_blank" className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm hover:border-green"><ExternalLink size={14} /> Open</a>
            </div>
          </section>

          <section>
            <h3 className="text-[15px]">Used in</h3>
            {usage === null ? <Loader2 size={16} className="mt-2 animate-spin text-ink-soft" /> : usage.length === 0 ? (
              <p className="mt-1 text-[14px] text-ink-soft">Not used in any article.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {usage.map((u) => (
                  <li key={u.id}>
                    <Link href={`/admin/articles/${u.id}`} className="flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-[14px] hover:border-green">
                      <FileText size={15} className="shrink-0 text-ink-soft" /> <span className="min-w-0 flex-1 truncate">{u.title}</span>
                      <span className="shrink-0 text-[12px] text-ink-soft">{u.asCover ? "cover · " : ""}{u.locale.toUpperCase()} · {u.status}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <div className="border-t border-line px-5 py-3">
          <button onClick={del} disabled={!!busy} className="flex items-center gap-2 rounded-full px-3 py-2 text-sm text-[#B42318] hover:bg-[#FDECEC]"><Trash2 size={15} /> Remove from library</button>
        </div>
      </aside>
    </div>
  );
}
