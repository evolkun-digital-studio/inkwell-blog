"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ExternalLink, GripVertical, ImagePlus, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { CATEGORY_ICONS, iconFor } from "@/lib/category-icons";
import { cn, slugify } from "@/lib/utils";
import { ImagePicker } from "@/components/editor/image-picker";
import { ALT_MAX } from "@/components/editor/figure-image";
import { Card } from "./shell";

type Lang = "en" | "nl" | "fr";
type Loc = Record<Lang, string>;
export type CategoryRow = {
  id: string; slug: string; name: Loc; description: Loc; icon: string; color: string; coverImage: string | null; coverAlt: string | null; order: number; posts: number;
};
type Form = Omit<CategoryRow, "order" | "posts" | "id"> & { id?: string };

const LANGS: [Lang, string][] = [["en", "English"], ["nl", "Nederlands"], ["fr", "Français"]];
const COLORS = ["#4E6B44", "#3A5233", "#6B8F5E", "#4A3F6B", "#5E5385", "#C08A3E", "#B9763A", "#A4553F", "#3F6B6B", "#6B6A5C"];
const empty = (): Form => ({ slug: "", name: { en: "", nl: "", fr: "" }, description: { en: "", nl: "", fr: "" }, icon: "folder", color: "#4E6B44", coverImage: null, coverAlt: null });
const input = "w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[15px] outline-none placeholder:text-ink-faint focus:border-green";

async function call(method: string, body: unknown) {
  const r = await fetch("/api/admin/categories", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { ok: r.ok, data: await r.json().catch(() => ({})) };
}

export function CategoriesManager({ initial }: { initial: CategoryRow[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [form, setForm] = useState<Form | null>(null);
  const [del, setDel] = useState<CategoryRow | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [msg, setMsg] = useState("");

  const [synced, setSynced] = useState(initial);
  if (synced !== initial) { setSynced(initial); setRows(initial); }
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 2600); };

  const saveOrder = async (next: CategoryRow[]) => {
    setRows(next);
    const { ok } = await call("PUT", { ids: next.map((r) => r.id) });
    flash(ok ? "Order saved" : "Couldn't save the order");
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= rows.length || from === to) return;
    const next = [...rows];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    saveOrder(next);
  };

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-[15px] text-ink-soft">{rows.length} categor{rows.length === 1 ? "y" : "ies"} · drag to reorder (this order is used on the website)</p>
        <button onClick={() => setForm(empty())} className="ml-auto flex items-center gap-2 rounded-full bg-green px-4 py-2 text-[15px] text-cream hover:bg-green-dark"><Plus size={17} /> New category</button>
      </div>

      {rows.length === 0 ? (
        <Card className="mt-6 p-14 text-center text-ink-soft">No categories yet. Create the first one, or create them inline from the article editor.</Card>
      ) : (
        <Card className="mt-6 overflow-hidden">
          <ul>
            {rows.map((c, i) => {
              const Icon = iconFor(c.icon);
              return (
                <li key={c.id} draggable onDragStart={() => setDrag(i)} onDragEnd={() => setDrag(null)}
                  onDragOver={(e) => { e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); if (drag !== null) move(drag, i); setDrag(null); }}
                  className={cn("flex items-center gap-3 border-b border-line px-3 py-3 last:border-0 sm:px-4", drag === i && "opacity-40")}>
                  <span className="cursor-grab text-ink-faint" aria-hidden><GripVertical size={18} /></span>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full" style={{ background: `${c.color}22`, color: c.color }}>
                    {c.coverImage ? <img src={c.coverImage} alt="" className="h-full w-full object-cover" /> : <Icon size={19} strokeWidth={1.6} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[16px]">{c.name.en} <span className="text-ink-soft">· {c.name.nl} · {c.name.fr}</span></p>
                    <p className="truncate text-[13px] text-ink-soft">/category/{c.slug} · {c.posts} article{c.posts === 1 ? "" : "s"}</p>
                  </div>
                  <div className="flex items-center">
                    <button onClick={() => move(i, i - 1)} disabled={i === 0} className="tap text-ink-soft hover:text-ink disabled:opacity-25" aria-label={`Move ${c.name.en} up`}><ArrowUp size={16} /></button>
                    <button onClick={() => move(i, i + 1)} disabled={i === rows.length - 1} className="tap text-ink-soft hover:text-ink disabled:opacity-25" aria-label={`Move ${c.name.en} down`}><ArrowDown size={16} /></button>
                    <a href={`/en/category/${c.slug}`} target="_blank" className="tap text-ink-soft hover:text-ink" aria-label={`View ${c.name.en} on the site`}><ExternalLink size={16} /></a>
                    <button onClick={() => setForm({ ...c })} className="tap text-ink-soft hover:text-green" aria-label={`Edit ${c.name.en}`}><Pencil size={16} /></button>
                    <button onClick={() => setDel(c)} className="tap text-ink-soft hover:text-[#B42318]" aria-label={`Delete ${c.name.en}`}><Trash2 size={16} /></button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {form && <CategoryForm initial={form} onClose={() => setForm(null)} onSaved={(m) => { setForm(null); flash(m); router.refresh(); }} />}
      {del && <DeleteDialog cat={del} others={rows.filter((r) => r.id !== del.id)} onClose={() => setDel(null)} onDone={(m) => { setDel(null); flash(m); router.refresh(); }} />}
      {msg && <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-sm text-cream shadow-lg" role="status">{msg}</div>}
    </div>
  );
}

function CategoryForm({ initial, onClose, onSaved }: { initial: Form; onClose: () => void; onSaved: (m: string) => void }) {
  const [f, setF] = useState<Form>(initial);
  const [lang, setLang] = useState<Lang>("en");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [picker, setPicker] = useState(false);
  const [iconQ, setIconQ] = useState("");
  const slugAuto = !initial.id;

  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  const setName = (v: string) => setF((x) => ({ ...x, name: { ...x.name, [lang]: v }, ...(slugAuto && lang === "en" ? { slug: slugify(v).slice(0, 60) } : {}) }));
  const save = async () => {
    if (!f.name.en.trim() && !f.name.nl.trim() && !f.name.fr.trim()) { setErr("Give the category a name (at least in one language)."); return; }
    if (f.coverImage && !(f.coverAlt ?? "").trim()) { setErr("Add alt text for the cover image."); return; }
    setBusy(true); setErr("");
    const { ok, data } = await call(f.id ? "PATCH" : "POST", f);
    setBusy(false);
    if (!ok) { setErr(data.error ?? "Couldn't save"); return; }
    onSaved(f.id ? "Category updated" : "Category created");
  };
  const icons = Object.keys(CATEGORY_ICONS).filter((k) => !iconQ || k.includes(iconQ.toLowerCase()));

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-[#1d1830]/40" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal aria-label={f.id ? "Edit category" : "New category"}
        className="flex h-full w-full max-w-[560px] flex-col bg-paper shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 className="text-[28px] leading-none">{f.id ? "Edit category" : "New category"}</h2>
          <button onClick={onClose} className="tap -mr-2 text-ink-soft" aria-label="Close"><X size={22} /></button>
        </div>
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-6">
          <div>
            <div className="mb-3 inline-flex rounded-xl bg-surface p-1 text-[14px]" role="tablist" aria-label="Language">
              {LANGS.map(([k, l]) => (
                <button key={k} role="tab" aria-selected={lang === k} onClick={() => setLang(k)} className={cn("rounded-lg px-3 py-1.5", lang === k ? "bg-white text-green shadow-sm" : "text-ink-soft")}>
                  {l}{!f.name[k].trim() && <span className="ml-1 text-amber" aria-label="missing">•</span>}
                </button>
              ))}
            </div>
            <label className="block"><span className="mb-1.5 flex justify-between text-[15px]">Name <span className="text-sm text-ink-soft">{f.name[lang].length}/120</span></span>
              <input value={f.name[lang]} maxLength={120} onChange={(e) => setName(e.target.value)} className={input} placeholder={lang === "en" ? "e.g. Health & Food" : f.name.en || "Name"} /></label>
            <label className="mt-4 block"><span className="mb-1.5 flex justify-between text-[15px]">Description <span className="text-sm text-ink-soft">{f.description[lang].length}/400</span></span>
              <textarea rows={3} value={f.description[lang]} maxLength={400} onChange={(e) => set({ description: { ...f.description, [lang]: e.target.value } })} className={input} placeholder="One or two sentences shown on the category page" /></label>
          </div>
          <label className="block"><span className="mb-1.5 block text-[15px]">Link</span>
            <span className="flex items-center rounded-xl border border-line bg-white pl-3.5 text-[15px] focus-within:border-green">
              <span className="text-ink-soft">/category/</span>
              <input value={f.slug} onChange={(e) => set({ slug: slugify(e.target.value).slice(0, 60) })} className="admin-field-unstyled min-w-0 flex-1 bg-transparent py-2.5 pr-3 outline-none" />
            </span>
            <span className="mt-1 block text-[13px] text-ink-soft">The same link is used in every language.</span></label>

          <div>
            <p className="mb-2 flex items-center justify-between text-[15px]">Icon <input value={iconQ} onChange={(e) => setIconQ(e.target.value)} placeholder="Search icons" aria-label="Search icons" className="w-36 rounded-lg border border-line bg-white px-2 py-1 text-[13px] outline-none focus:border-green" /></p>
            <div className="grid grid-cols-8 gap-1.5" role="radiogroup" aria-label="Icon">
              {icons.map((k) => {
                const I = CATEGORY_ICONS[k];
                return (
                  <button key={k} role="radio" aria-checked={f.icon === k} title={k} aria-label={k} onClick={() => set({ icon: k })}
                    className={cn("flex aspect-square items-center justify-center rounded-lg border", f.icon === k ? "border-green bg-green-tint text-green" : "border-line bg-white text-ink-soft hover:border-green")}>
                    <I size={18} strokeWidth={1.6} />
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <p className="mb-2 text-[15px]">Colour</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colour">
              {COLORS.map((c) => <button key={c} role="radio" aria-checked={f.color === c} aria-label={c} onClick={() => set({ color: c })} className={cn("h-8 w-8 rounded-full border-2", f.color === c ? "border-ink" : "border-transparent")} style={{ background: c }} />)}
              <input type="color" value={f.color} onChange={(e) => set({ color: e.target.value })} aria-label="Custom colour" className="h-8 w-10 cursor-pointer rounded border border-line bg-white" />
            </div>
          </div>
          <div>
            <p className="mb-2 text-[15px]">Cover image <span className="text-ink-soft">(optional)</span></p>
            {f.coverImage ? (
              <div className="space-y-3">
                <img src={f.coverImage} alt="" className="aspect-[16/9] w-full rounded-xl object-cover" />
                <label className="block"><span className="mb-1.5 flex justify-between text-[15px]">Alt text <span className="text-sm text-ink-soft">{(f.coverAlt ?? "").length}/{ALT_MAX}</span></span>
                  <input value={f.coverAlt ?? ""} maxLength={ALT_MAX} onChange={(e) => set({ coverAlt: e.target.value })} className={cn(input, !(f.coverAlt ?? "").trim() && "border-amber")} /></label>
                <div className="flex gap-2">
                  <button onClick={() => setPicker(true)} className="rounded-full border border-line px-4 py-1.5 text-sm">Replace</button>
                  <button onClick={() => set({ coverImage: null, coverAlt: null })} className="rounded-full px-4 py-1.5 text-sm text-[#B42318]">Remove</button>
                </div>
              </div>
            ) : (
              <button onClick={() => setPicker(true)} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line py-6 text-sm text-ink-soft hover:border-green"><ImagePlus size={17} /> Add a cover image</button>
            )}
          </div>
          {err && <p className="rounded-xl bg-[#FDECEC] px-3 py-2 text-sm text-[#8A1C14]" role="alert">{err}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
          <button onClick={onClose} className="rounded-full px-4 py-2 text-[15px] text-ink-soft hover:bg-black/[0.04]">Cancel</button>
          <button onClick={save} disabled={busy} className="flex items-center gap-2 rounded-full bg-green px-5 py-2 text-[15px] text-cream hover:bg-green-dark disabled:opacity-60">
            {busy && <Loader2 size={15} className="animate-spin" />} {f.id ? "Save changes" : "Create category"}
          </button>
        </div>
      </div>
      {picker && (
        <ImagePicker mode="cover" onClose={() => setPicker(false)} defaultQuery={f.name.en || "nature"} article={{ title: f.name.en, subtitle: f.description.en, locale: "en" }}
          onPick={(img) => { set({ coverImage: img.url, coverAlt: img.alt }); setPicker(false); }} />
      )}
    </div>
  );
}

function DeleteDialog({ cat, others, onClose, onDone }: { cat: CategoryRow; others: CategoryRow[]; onClose: () => void; onDone: (m: string) => void }) {
  const [moveTo, setMoveTo] = useState<string>(others[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const go = async () => {
    setBusy(true);
    const { ok, data } = await call("DELETE", { id: cat.id, moveTo: moveTo || null });
    setBusy(false);
    if (!ok) { setErr(data.error ?? "Couldn't delete"); return; }
    onDone(`Deleted · ${data.moved} article${data.moved === 1 ? "" : "s"} moved`);
  };
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#1d1830]/40 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} role="alertdialog" aria-modal aria-labelledby="del-title" className="w-full max-w-md rounded-card bg-paper p-6 shadow-2xl">
        <h2 id="del-title" className="text-[28px] leading-tight">Delete “{cat.name.en}”?</h2>
        <p className="mt-2 text-[15px] text-ink-soft">{cat.posts ? `${cat.posts} article${cat.posts === 1 ? " uses" : "s use"} this category. Where should ${cat.posts === 1 ? "it" : "they"} go?` : "No articles use this category."}</p>
        {cat.posts > 0 && (
          <label className="mt-4 block"><span className="mb-1.5 block text-[15px]">Move articles to…</span>
            <select value={moveTo} onChange={(e) => setMoveTo(e.target.value)} className={input}>
              {others.map((o) => <option key={o.id} value={o.id}>{o.name.en}</option>)}
              <option value="">No category</option>
            </select></label>
        )}
        {err && <p className="mt-3 text-sm text-[#B42318]">{err}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-full px-4 py-2 text-[15px] text-ink-soft hover:bg-black/[0.04]">Cancel</button>
          <button onClick={go} disabled={busy} className="flex items-center gap-2 rounded-full bg-[#B42318] px-5 py-2 text-[15px] text-[#fff] disabled:opacity-60">{busy && <Loader2 size={15} className="animate-spin" />} Delete</button>
        </div>
      </div>
    </div>
  );
}
