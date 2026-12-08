"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import {
  CalendarClock, Check, ChevronDown, ChevronRight, FileText, History, ImageIcon, ListTree, Loader2, Plus, Search, Sparkles, Tags, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CONTENT_TYPES } from "@/lib/content-types";
import { seoChecks } from "@/lib/seo-score";
import { AIPanel } from "./ai-panel";
import { PlagPanel, ScoreRing } from "./plag-panel";
import { LANG_LABEL, type CategoryOption, type Draft, type Lang, type PlagResult } from "./types";
import { ALT_MAX, imagesMissingAlt } from "./figure-image";

export type SideTab = "document" | "seo" | "enrich";

type Common = {
  editor: Editor; draft: Draft; update: (p: Partial<Draft>) => void; save: () => Promise<void>;
  publications: { id: string; name: string }[]; isAdmin: boolean;
  categories: CategoryOption[]; onCategoryCreated: (c: CategoryOption) => void;
  onFocusImage: (pos: number) => void; onFocusCover: () => void; coverSignal: number;
};

const input = "w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[15px] outline-none placeholder:text-ink-faint focus:border-green";
const label = "mb-1.5 flex items-center justify-between text-[15px]";

function Section({ title, icon: Icon, children, defaultOpen = true, aside, onOpen, id, openSignal }: {
  title: string; icon: typeof FileText; children: React.ReactNode; defaultOpen?: boolean; aside?: React.ReactNode; onOpen?: () => void;
  id?: string; openSignal?: number;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const ref = useRef<HTMLElement>(null);
  // opened (and scrolled to) from elsewhere, e.g. "Fix cover" in the SEO checklist
  const [seenSignal, setSeenSignal] = useState(openSignal);
  if (seenSignal !== openSignal) {
    setSeenSignal(openSignal);
    if (openSignal) setOpen(true);
  }
  useEffect(() => {
    if (!openSignal) return;
    const id = setTimeout(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    return () => clearTimeout(id);
  }, [openSignal]);
  return (
    <section ref={ref} id={id} className="border-b border-black/[0.06] px-5 py-4">
      <button onClick={() => { setOpen((v) => !v); if (!open) onOpen?.(); }} className="flex w-full items-center gap-3 text-left" aria-expanded={open}>
        <Icon size={18} strokeWidth={1.5} className="text-ink-soft" />
        <span className="flex-1 text-[16px]">{title}</span>
        {aside}
        {open ? <ChevronDown size={17} className="text-ink-soft" /> : <ChevronRight size={17} className="text-ink-soft" />}
      </button>
      {open && <div className="mt-4 space-y-5">{children}</div>}
    </section>
  );
}

export function Sidebar(props: Common & {
  tab: SideTab; setTab: (t: SideTab) => void; onAction: (a: "schedule" | "unschedule" | "unpublish", when?: string) => Promise<void>;
  busy: string; plag: PlagResult | null; runCheck: () => Promise<PlagResult | null>; fixPlagiarism: (r: PlagResult) => Promise<PlagResult | null>;
  selection: string; onPickCover: () => void; onRestore: (r: { title: string; subtitle: string | null; content: string }) => void;
  onOpenTranslation: (id: string) => void;
}) {
  const { tab, setTab } = props;
  return (
    <div className="flex h-full flex-col">
      <div className="p-4">
        <div className="grid grid-cols-3 rounded-xl bg-black/[0.05] p-1 text-[15px]">
          {([["document", "Document", FileText], ["seo", "SEO", Search], ["enrich", "Enrich", Sparkles]] as const).map(([k, l, Icon]) => (
            <button key={k} onClick={() => setTab(k)} className={cn("flex items-center justify-center gap-1.5 rounded-lg py-2", tab === k ? "bg-white shadow-sm" : "text-ink-soft")}>
              <Icon size={15} /> {l}
            </button>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === "document" && <DocumentTab {...props} />}
        {tab === "seo" && <SeoTab {...props} />}
        {tab === "enrich" && (
          <div className="px-5 pb-10">
            <p className="mb-4 text-sm text-ink-soft">Write, rewrite and translate with AI. Select text in the editor to edit it.</p>
            <AIPanel editor={props.editor} draft={props.draft} update={props.update} selection={props.selection} save={props.save}
              runCheck={props.runCheck} fixPlagiarism={props.fixPlagiarism} onOpenTranslation={props.onOpenTranslation} />
            <button onClick={props.onPickCover} className="mt-2 flex w-full items-center justify-center gap-2 rounded-full border border-black/[0.1] py-2.5 text-sm hover:bg-black/[0.03]">
              <ImageIcon size={16} /> Generate or pick a cover image
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Document ---------------- */

function at(daysAhead: number, hour = 9, weekday?: number) {
  const d = new Date();
  if (weekday !== undefined) { const diff = (weekday + 7 - d.getDay()) % 7 || 7; d.setDate(d.getDate() + diff); }
  else d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, 0, 0, 0);
  return d;
}
const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

function DocumentTab({ editor, draft, update, publications, onAction, busy, onPickCover, onRestore, categories, onCategoryCreated, coverSignal }: Parameters<typeof Sidebar>[0]) {
  const [altBusy, setAltBusy] = useState(false);
  const [altErr, setAltErr] = useState("");
  const generateAlt = async () => {
    if (!draft.coverImage) return;
    setAltBusy(true); setAltErr("");
    const r = await fetch("/api/ai/alt", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: draft.title, summary: draft.subtitle, imageUrl: draft.coverImage, description: draft.coverAlt || draft.focusKeyword, language: draft.locale }) });
    const d = await r.json().catch(() => ({}));
    setAltBusy(false);
    if (!r.ok || !d.alt) { setAltErr(d.error ?? "Couldn't generate alt text"); return; }
    update({ coverAlt: String(d.alt).slice(0, ALT_MAX) });
  };
  const [when, setWhen] = useState("");
  const [tag, setTag] = useState("");
  const tz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "";
  const status = draft.status;

  const statusText: Record<string, string> = {
    draft: "Not published yet. Publish now, or choose a time below.",
    unpublished: "Taken offline. Readers can't see it. Publish again whenever you're ready.",
    published: "Live on the website. Changes go live when you click Update.",
    scheduled: `Will publish automatically on ${draft.scheduledAt ? new Date(draft.scheduledAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "—"}.`,
  };

  const addTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter" && e.key !== ",") return;
    e.preventDefault();
    const v = tag.trim().replace(/,$/, "");
    if (v && draft.tags.length < 20 && !draft.tags.includes(v)) update({ tags: [...draft.tags, v] });
    setTag("");
  };

  return (
    <div>
      <section className="border-b border-black/[0.06] px-5 pb-5">
        <div className="flex items-center justify-between">
          <h3 className="text-[16px]">Publishing</h3>
          <StatusChip status={status} />
        </div>
        <p className="mt-2 text-[15px] text-ink-soft">{statusText[status] ?? statusText.draft}</p>

        {status === "scheduled" ? (
          <button onClick={() => onAction("unschedule")} disabled={!!busy} className="mt-4 rounded-full border border-black/[0.1] px-4 py-2 text-sm">Cancel schedule</button>
        ) : status === "published" ? (
          <button onClick={() => onAction("unpublish")} disabled={!!busy} className="mt-4 rounded-full border border-black/[0.1] px-4 py-2 text-sm hover:bg-black/[0.03]">
            {busy === "unpublish" ? <Loader2 size={14} className="animate-spin" /> : "Unpublish"}
          </button>
        ) : (
          <div className="mt-4 rounded-2xl bg-black/[0.04] p-4">
            <p className="flex items-center gap-2 text-[15px]"><CalendarClock size={17} /> Schedule</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[["Tomorrow, 9:00", at(1)], ["Next Monday, 9:00", at(0, 9, 1)], ["In a week", at(7)]].map(([l, d]) => (
                <button key={l as string} onClick={() => setWhen(toLocalInput(d as Date))}
                  className={cn("rounded-full border bg-white px-3 py-1.5 text-sm", when === toLocalInput(d as Date) ? "border-[#4E6B44] text-[#4E6B44]" : "border-black/[0.08]")}>{l as string}</button>
              ))}
            </div>
            <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} min={toLocalInput(new Date())} className={cn(input, "mt-3")} aria-label="Publish at" />
            <p className="mt-2 text-sm text-ink-soft">Your local time ({tz}).</p>
            <button onClick={() => onAction("schedule", new Date(when).toISOString())} disabled={!when || !!busy}
              className="mt-3 flex items-center gap-2 rounded-full bg-[#4E6B44] px-4 py-1.5 text-sm text-white disabled:opacity-40">
              {busy === "schedule" && <Loader2 size={14} className="animate-spin" />} Schedule
            </button>
          </div>
        )}
      </section>

      <Section title="Organize" icon={Tags}>
        <label className="block"><span className={label}>Content Type</span>
          <select value={draft.contentType} onChange={(e) => update({ contentType: e.target.value })} className={input}>
            {CONTENT_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select></label>
        <div><span className={label}>Category</span>
          <CategorySelect value={draft.categoryId} options={categories} onChange={(id) => update({ categoryId: id })} onCreated={onCategoryCreated} /></div>
        <div>
          <span className={label}>Tags <span className="text-sm font-normal text-ink-soft">{draft.tags.length}/20</span></span>
          <div className={cn(input, "flex min-h-[48px] flex-wrap items-center gap-1.5 py-2")}>
            {draft.tags.map((t) => (
              <span key={t} className="flex items-center gap-1 rounded-md bg-black/[0.05] px-2 py-0.5 text-sm">{t}
                <button onClick={() => update({ tags: draft.tags.filter((x) => x !== t) })} aria-label={`Remove ${t}`}><X size={12} /></button></span>
            ))}
            {draft.tags.length < 20 && <input value={tag} onChange={(e) => setTag(e.target.value)} onKeyDown={addTag} placeholder={draft.tags.length ? "" : "Add a tag"} className="admin-field-unstyled min-w-[90px] flex-1 bg-transparent outline-none" />}
          </div>
          <p className="mt-1.5 text-sm text-ink-soft">Press Return to add.</p>
        </div>
        <label className="block"><span className={label}>Custom author name <span className="text-sm font-normal text-ink-soft">{draft.byline.length}/100</span></span>
          <input value={draft.byline} maxLength={100} onChange={(e) => update({ byline: e.target.value })} placeholder="Rafael" className={input} />
          <span className="mt-1.5 block text-sm text-ink-soft">Shown publicly on this article. It does not change the admin login.</span></label>
        <label className="block"><span className={label}>Publish date</span>
          <input type="date" value={draft.publishedAt ?? ""} onChange={(e) => update({ publishedAt: e.target.value || null })} className={input} />
          <span className="mt-1.5 block text-sm text-ink-soft">Shown on the website. Leave blank on drafts to use the moment they are published.</span></label>
        <label className="block"><span className={label}>Language</span>
          <select value={draft.locale} onChange={(e) => update({ locale: e.target.value as Lang })} className={input}>
            {(Object.keys(LANG_LABEL) as Lang[]).map((l) => <option key={l} value={l}>{LANG_LABEL[l]}</option>)}
          </select></label>
        <label className="block"><span className={label}>Publication</span>
          <select value={draft.publicationId ?? ""} onChange={(e) => update({ publicationId: e.target.value || null })} className={input}>
            <option value="">None</option>
            {publications.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select></label>
        <div className="space-y-3 rounded-xl bg-black/[0.03] p-4">
          <Toggle checked={draft.isFeatured} onChange={(v) => update({ isFeatured: v })} label="Featured" hint="Show in the Featured tab." />
          <Toggle checked={draft.isStaffPick} onChange={(v) => update({ isStaffPick: v })} label="Staff pick" hint="Show in the Staff Picks sidebar." />
        </div>
      </Section>

      <Section title="Image details" icon={ImageIcon} defaultOpen={false} id="image-details" openSignal={coverSignal}
        aside={draft.coverImage && !draft.coverAlt.trim() ? <span className="mr-2 rounded-full bg-amber px-2 py-0.5 text-[12px] text-[#2F3A2C]">Alt missing</span> : null}>
        {draft.coverImage ? (
          <>
            <img src={draft.coverImage} alt="" className="aspect-video w-full rounded-xl object-cover" />
            <div>
              <label htmlFor="cover-alt" className={label}>Alt text <span className={cn("text-sm tabular-nums", draft.coverAlt.length > ALT_MAX - 10 ? "text-[#8A5A14]" : "text-ink-soft")}>{draft.coverAlt.length}/{ALT_MAX}</span></label>
              <textarea id="cover-alt" rows={2} value={draft.coverAlt} maxLength={ALT_MAX} onChange={(e) => update({ coverAlt: e.target.value })}
                placeholder="Describe the image for screen readers and SEO" className={cn(input, "resize-none", !draft.coverAlt.trim() && "border-amber")} />
              <button type="button" onClick={generateAlt} disabled={altBusy}
                className="mt-2 flex items-center gap-2 rounded-full border border-green px-3.5 py-1.5 text-sm text-green hover:bg-green-tint disabled:opacity-50">
                {altBusy ? <Loader2 size={14} className="animate-spin" /> : <span aria-hidden>✨</span>} Generate alt text
              </button>
              {altErr && <p className="mt-1.5 text-sm text-[#B42318]">{altErr}</p>}
            </div>
            <label className="block"><span className={label}>Caption / credit</span>
              <input value={(draft.coverCredit ?? "").replace(/<[^>]+>/g, "")} onChange={(e) => update({ coverCredit: e.target.value })} className={input} /></label>
            <div className="flex gap-2">
              <button onClick={onPickCover} className="rounded-full border border-black/[0.1] px-4 py-2 text-sm">Replace</button>
              <button onClick={() => update({ coverImage: null, coverAlt: "", coverCredit: null })} className="rounded-full px-4 py-2 text-sm text-red-600">Remove</button>
            </div>
          </>
        ) : (
          <button onClick={onPickCover} className="w-full rounded-xl border border-dashed border-black/[0.15] py-6 text-sm text-ink-soft">Add a cover image</button>
        )}
      </Section>

      <Outline editor={editor} />
      <Revisions postId={draft.id} onRestore={onRestore} />
    </div>
  );
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={cn("relative mt-0.5 h-6 w-10 shrink-0 rounded-full transition", checked ? "bg-[#4E6B44]" : "bg-black/[0.15]")}>
        <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", checked ? "left-[18px]" : "left-0.5")} />
      </button>
      <span><span className="block text-[15px]">{label}</span><span className="block text-sm text-ink-soft">{hint}</span></span>
    </label>
  );
}

export function StatusChip({ status }: { status: string }) {
  const s: Record<string, string> = {
    draft: "bg-black/[0.05] text-ink-soft", published: "bg-[#E8F5EC] text-[#167A3A]", scheduled: "bg-[#E6ECDD] text-[#4E6B44]", unpublished: "bg-[#FFF4E5] text-[#B45309]",
  };
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] capitalize", s[status] ?? s.draft)}><span className="h-1.5 w-1.5 rounded-full bg-current" />{status}</span>;
}

function Outline({ editor }: { editor: Editor }) {
  const [heads, setHeads] = useState<{ level: number; text: string; pos: number }[]>([]);
  useEffect(() => {
    const read = () => {
      const out: { level: number; text: string; pos: number }[] = [];
      editor.state.doc.descendants((n, pos) => {
        if (n.type.name === "heading" && n.textContent.trim()) out.push({ level: n.attrs.level, text: n.textContent, pos });
        return n.isBlock && n.type.name !== "heading";
      });
      setHeads(out);
    };
    read();
    editor.on("update", read);
    return () => { editor.off("update", read); };
  }, [editor]);
  const go = (pos: number) => {
    editor.chain().focus().setTextSelection(pos + 1).run();
    const dom = editor.view.nodeDOM(pos) as HTMLElement | null;
    dom?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  return (
    <Section title="Outline" icon={ListTree}>
      {heads.length === 0 ? (
        <p className="text-[15px] text-ink-soft">Add headings (H2–H4) and they&apos;ll appear here as a clickable outline.</p>
      ) : (
        <ul className="space-y-1">
          {heads.map((h, i) => (
            <li key={i}><button onClick={() => go(h.pos)} className="w-full truncate rounded-md px-2 py-1 text-left text-[15px] hover:bg-black/[0.04]" style={{ paddingLeft: (h.level - 2) * 16 + 8 }}>{h.text}</button></li>
          ))}
        </ul>
      )}
    </Section>
  );
}

type Rev = { id: string; title: string; subtitle: string | null; content: string; note: string | null; createdAt: string; name: string | null };

function Revisions({ postId, onRestore }: { postId?: string; onRestore: (r: Rev) => void }) {
  const [revs, setRevs] = useState<Rev[] | null>(null);
  const load = async () => {
    if (!postId) return;
    const r = await fetch(`/api/admin/posts/${postId}/revisions`);
    if (r.ok) setRevs((await r.json()).revisions);
  };
  return (
    <Section title="Revision history" icon={History} defaultOpen={false} onOpen={load}
      aside={!postId ? <span className="mr-2 text-sm text-ink-soft">After first save</span> : null}>
      {!postId ? <p className="text-[15px] text-ink-soft">Versions appear here once the article is saved.</p>
        : revs === null ? <Loader2 size={16} className="animate-spin text-ink-soft" />
        : revs.length === 0 ? <p className="text-[15px] text-ink-soft">No versions yet. Click Save draft to create one.</p>
        : (
          <ul className="space-y-2">
            {revs.map((r) => (
              <li key={r.id} className="flex items-center gap-3 rounded-xl border border-black/[0.06] p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{new Date(r.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</p>
                  <p className="truncate text-xs text-ink-soft">{r.note ?? "Saved"} · {r.name ?? "—"}</p>
                </div>
                <button onClick={() => { if (window.confirm("Replace the editor content with this version? You can undo.")) onRestore(r); }}
                  className="text-sm text-[#4E6B44]">Restore</button>
              </li>
            ))}
          </ul>
        )}
    </Section>
  );
}

/* ---------------- SEO ---------------- */

function SeoTab({ editor, draft, update, plag, runCheck, fixPlagiarism, onFocusImage, onFocusCover }: Parameters<typeof Sidebar>[0]) {
  const [content, setContent] = useState(editor.getHTML());
  useEffect(() => {
    const f = () => setContent(editor.getHTML());
    editor.on("update", f);
    return () => { editor.off("update", f); };
  }, [editor]);
  const checks = useMemo(() => seoChecks({ ...draft, content }), [draft, content]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const noAlt = useMemo(() => imagesMissingAlt(editor.state.doc), [editor, content]);
  const score = checks.reduce((n, c) => n + (c.ok ? c.weight : 0), 0);
  const [busy, setBusy] = useState(false);
  const [titles, setTitles] = useState<string[]>([]);
  const [err, setErr] = useState("");

  const generate = async () => {
    setBusy(true); setErr("");
    const r = await fetch("/api/ai/meta", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: draft.title, content, language: draft.locale, keyword: draft.focusKeyword || undefined }) });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) { setErr(d.error ?? "Couldn't generate"); return; }
    setTitles(d.titles ?? []);
    update({
      metaDescription: d.metaDescription ?? draft.metaDescription, slug: draft.status === "published" ? draft.slug : d.slug ?? draft.slug,
      subtitle: draft.subtitle || d.subtitle || "", tags: draft.tags.length ? draft.tags : (d.tags ?? []).slice(0, 8),
      metaTitle: draft.metaTitle || draft.title || d.titles?.[0] || "",
    });
  };

  const metaTitle = draft.metaTitle || draft.title || "Untitled article";
  const desc = draft.metaDescription || draft.subtitle || "Add a meta description so search engines show a helpful summary.";
  return (
    <div className="space-y-6 px-5 pb-10">
      <div className="flex items-center gap-5 rounded-2xl bg-black/[0.03] p-4">
        <ScoreRing score={score} threshold={70} size={84} />
        <div><p className="text-[16px]">SEO score</p><p className="text-sm text-ink-soft">{checks.filter((c) => !c.ok).length} things to improve</p></div>
      </div>

      <button onClick={generate} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-full bg-ink py-2.5 text-sm text-white disabled:opacity-50">
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} Generate meta with AI
      </button>
      {err && <p className="text-sm text-red-600">{err}</p>}
      {titles.length > 0 && (
        <div><p className={label}>Title ideas</p>
          <ul className="space-y-1.5">{titles.map((t) => (
            <li key={t} className="flex items-start gap-2 rounded-lg border border-black/[0.06] p-2.5 text-sm"><span className="flex-1">{t}</span>
              <button onClick={() => update({ title: t, metaTitle: t })} className="text-[#4E6B44]">Use</button></li>
          ))}</ul>
        </div>
      )}

      <label className="block"><span className={label}>Focus keyword</span>
        <input value={draft.focusKeyword} onChange={(e) => update({ focusKeyword: e.target.value })} placeholder="e.g. b2b marketing strategy" className={input} /></label>
      <label className="block"><span className={label}>Meta title <span className={cn("text-sm font-normal", metaTitle.length > 60 ? "text-red-600" : "text-ink-soft")}>{(draft.metaTitle || draft.title).length}/60</span></span>
        <input value={draft.metaTitle} onChange={(e) => update({ metaTitle: e.target.value })} placeholder={draft.title || "Uses the article title"} className={input} /></label>
      <label className="block"><span className={label}>Meta description <span className={cn("text-sm font-normal", draft.metaDescription.length > 160 ? "text-red-600" : "text-ink-soft")}>{draft.metaDescription.length}/160</span></span>
        <textarea value={draft.metaDescription} onChange={(e) => update({ metaDescription: e.target.value })} rows={3} placeholder="Uses the summary if empty" className={input} /></label>

      <div>
        <p className={label}>Google preview</p>
        <div className="rounded-xl border border-black/[0.08] p-4">
          <p className="truncate text-xs text-[#4D5156]">{typeof window !== "undefined" ? window.location.host : ""} › {draft.locale} › {draft.slug || "your-article-link"}</p>
          <p className="mt-1 line-clamp-1 text-[18px] text-[#1A0DAB]">{metaTitle}</p>
          <p className="mt-1 line-clamp-2 text-[13px] leading-5 text-[#4D5156]">{desc}</p>
        </div>
      </div>

      <div>
        <p className={label}>Checklist</p>
        <ul className="space-y-2">
          {checks.map((c) => (
            <li key={c.id} className="flex gap-2.5 text-sm">
              <span className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full", c.ok ? "bg-[#E8F5EC] text-[#167A3A]" : "bg-[#FDECEC] text-[#C2272D]")}>{c.ok ? <Check size={12} /> : <X size={12} />}</span>
              <span className="min-w-0 flex-1">
                <span className={c.ok ? "text-ink-soft" : "text-ink"}>{c.label}</span>
                {!c.ok && <span className="block text-xs text-ink-soft">{c.hint}</span>}
                {!c.ok && c.id === "cover" && draft.coverImage && (
                  <button onClick={onFocusCover} className="mt-1.5 flex items-center gap-2 rounded-lg border border-line bg-white p-1.5 pr-3 text-left text-xs hover:border-green">
                    <img src={draft.coverImage} alt="" className="h-8 w-12 rounded object-cover" /> Cover image — add alt text →
                  </button>
                )}
                {!c.ok && c.id === "imgAlt" && noAlt.length > 0 && (
                  <span className="mt-1.5 flex flex-col gap-1.5">
                    {noAlt.map((im) => (
                      <button key={im.pos} onClick={() => onFocusImage(im.pos)} className="flex items-center gap-2 rounded-lg border border-line bg-white p-1.5 pr-3 text-left text-xs hover:border-green">
                        <img src={im.src} alt="" className="h-8 w-12 rounded object-cover" /> Image {im.index} — no alt text, show it →
                      </button>
                    ))}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="border-t border-black/[0.06] pt-6">
        <p className="mb-3 text-[16px]">Originality (plagiarism)</p>
        <PlagPanel result={plag} runCheck={runCheck} fix={fixPlagiarism} words={content.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length} />
      </div>
    </div>
  );
}

/* ---------------- Category select (searchable, with inline create) ---------------- */

function CategorySelect({ value, options, onChange, onCreated }: {
  value: string | null; options: CategoryOption[]; onChange: (id: string | null) => void; onCreated: (c: CategoryOption) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.id === value) ?? null;
  const term = q.trim().toLowerCase();
  const list = options.filter((o) => !term || o.name.toLowerCase().includes(term) || o.slug.includes(term));
  const exact = options.some((o) => o.name.toLowerCase() === term);

  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const choose = (id: string | null) => { onChange(id); setOpen(false); setQ(""); };
  const create = async () => {
    const name = q.trim();
    if (!name) return;
    setBusy(true); setErr("");
    const r = await fetch("/api/admin/categories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: { en: name, nl: name, fr: name } }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setErr(d.error ?? "Couldn't create the category"); return; }
    const c = { id: d.id, name: d.name.en, slug: d.slug };
    onCreated(c);
    choose(c.id);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(i + 1, list.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (list[active]) choose(list[active].id); else if (term && !exact) create(); }
    else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="listbox" aria-expanded={open}
        className={cn(input, "flex items-center justify-between text-left")}>
        <span className={current ? "text-ink" : "text-ink-faint"}>{current?.name ?? "Choose a category"}</span>
        <ChevronDown size={16} className="text-ink-soft" />
      </button>
      {open && (
        <div className="absolute inset-x-0 top-[calc(100%+6px)] z-30 rounded-xl border border-line bg-white p-1.5 shadow-[0_12px_30px_-14px_rgba(47,58,44,.5)]">
          <div className="flex items-center gap-2 rounded-lg bg-surface px-2.5">
            <Search size={15} className="text-ink-soft" />
            <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} onKeyDown={onKey} placeholder="Search or create…"
              aria-label="Search categories" className="admin-field-unstyled h-9 w-full bg-transparent text-[15px] outline-none" />
          </div>
          <ul role="listbox" className="mt-1 max-h-60 overflow-y-auto">
            {value && <li><button type="button" onClick={() => choose(null)} className="w-full rounded-lg px-2.5 py-2 text-left text-sm text-ink-soft hover:bg-surface">No category</button></li>}
            {list.map((o, i) => (
              <li key={o.id} role="option" aria-selected={o.id === value}>
                <button type="button" onClick={() => choose(o.id)} onMouseEnter={() => setActive(i)}
                  className={cn("flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[15px]", i === active && "bg-surface")}>
                  {o.name} {o.id === value && <Check size={15} className="text-green" />}
                </button>
              </li>
            ))}
            {!list.length && !term && <li className="px-2.5 py-2 text-sm text-ink-soft">No categories yet.</li>}
          </ul>
          {term && !exact && (
            <button type="button" onClick={create} disabled={busy} className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-line px-2.5 py-2 text-left text-[15px] text-green hover:bg-green-tint">
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Create category “{q.trim()}”
            </button>
          )}
          {err && <p className="px-2.5 py-1.5 text-sm text-[#B42318]">{err}</p>}
        </div>
      )}
    </div>
  );
}
