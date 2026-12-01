"use client";
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EditorContent, useEditor } from "@tiptap/react";
import {
  AlertTriangle, ArrowLeft, Copy, ExternalLink, Eye, ImagePlus, ImageOff, Link2, Loader2, MoreHorizontal, PanelRight, Redo2, Rocket, Trash2, Undo2, X,
} from "lucide-react";
import { cn, slugify, wordCount } from "@/lib/utils";
import { RichTextEditor } from "@/components/admin/form-controls";
import { seoScore } from "@/lib/seo-score";
import { sanitizeRichHtml } from "@/lib/sanitize-html";
import { PlagiarismHighlight, findRanges, plagKey } from "./plag-decorations";
import { ImagePicker, type PickerMode, type PickerTab } from "./image-picker";
import { editorExtensions } from "./extensions";
import { imagesMissingAlt } from "./figure-image";
import { Toolbar, SlashMenu, type InsertAction } from "./toolbar";
import { Sidebar, StatusChip, type SideTab } from "./sidebar";
import { PreviewModal } from "./preview-modal";
import type { CategoryOption, Draft, PickedImage, PlagResult } from "./types";

type Props = {
  initial: Draft; publications: { id: string; name: string }[]; categories: CategoryOption[]; isAdmin: boolean; siteHost: string; initialTab?: SideTab;
};
type AltProblem = { cover: boolean; images: { pos: number; src: string; index: number }[] };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export function StudioEditor({ initial, publications, categories: initialCategories, isAdmin, siteHost, initialTab = "document" }: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(initial);
  // latest draft for async handlers (also updated synchronously in `update` and `send`)
  const draftRef = useRef(draft);
  useLayoutEffect(() => { draftRef.current = draft; }, [draft]);
  const [saveState, setSaveState] = useState<"idle" | "dirty" | "saving" | "saved" | "error">(initial.id ? "saved" : "idle");
  const [savedAt, setSavedAt] = useState<Date | null>(initial.updatedAt ? new Date(initial.updatedAt) : null);
  const [sideOpen, setSideOpen] = useState(true);
  const [tab, setTab] = useState<SideTab>(initialTab);
  const [picker, setPicker] = useState<null | { mode: PickerMode; tab: PickerTab; pos?: number }>(null);
  const [categories, setCategories] = useState<CategoryOption[]>(initialCategories);
  const [altBlocked, setAltBlocked] = useState<AltProblem | null>(null);
  const [coverSignal, setCoverSignal] = useState(0);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState("");
  const [plag, setPlag] = useState<PlagResult | null>(null);
  const [blocked, setBlocked] = useState<{ score: number; threshold: number } | null>(null);
  const [touched, setTouched] = useState(false);
  const [slugTouched, setSlugTouched] = useState(!!initial.id);
  const [selection, setSelection] = useState("");
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState("");
  const [, tick] = useState(0);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const summaryRef = useRef<HTMLTextAreaElement>(null);

  const live = draft.status === "published" || draft.status === "scheduled";
  const flash = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(""), 2500); }, []);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [...editorExtensions({ onReplaceImage: (pos) => setPicker({ mode: "replace", tab: "stock", pos }) }), PlagiarismHighlight],
    content: initial.content,
    editorProps: { attributes: { class: "article-body", "aria-label": "Article body" } },
    onUpdate: ({ editor }) => update({ content: editor.getHTML() }),
    onSelectionUpdate: ({ editor }) => {
      const { from, to } = editor.state.selection;
      setSelection(from === to ? "" : editor.state.doc.textBetween(from, to, "\n"));
    },
    onTransaction: () => tick((n) => n + 1),
  });

  // ---------- saving ----------
  const send = useCallback(async (action: string, extra: Record<string, unknown> = {}) => {
    const d = draftRef.current;
    const r = await fetch("/api/admin/posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...d, action, ...extra }) });
    const res = await r.json().catch(() => ({}));
    if (r.ok) {
      if (!d.id) {
        draftRef.current = { ...draftRef.current, id: res.id };
        window.history.replaceState(null, "", `/admin/articles/${res.id}`);
      }
      setDraft((x) => ({ ...x, id: res.id, slug: res.slug, status: res.status }));
      setSavedAt(new Date());
      setSaveState("saved");
    }
    return { ok: r.ok, status: r.status, res };
  }, []);

  const queue = useCallback(<T,>(fn: () => Promise<T>) => {
    const p = chain.current.then(fn, fn);
    chain.current = p;
    return p;
  }, []);

  const autosave = useCallback(() => queue(async () => {
    const d = draftRef.current;
    if (!d.title.trim() && wordCount(d.content) === 0) return;
    setSaveState("saving");
    const { ok } = await send("autosave");
    if (!ok) setSaveState("error");
  }), [queue, send]);

  const update = useCallback((patch: Partial<Draft>) => {
    setDraft((d) => {
      const next = { ...d, ...patch };
      if (patch.title !== undefined && !slugTouched && d.status !== "published") next.slug = slugify(patch.title);
      draftRef.current = next;
      return next;
    });
    setSaveState("dirty");
    clearTimeout(saveTimer.current);
    // published/scheduled articles only change when you click Update — no silent autosave to the live site
    if (draftRef.current.status !== "published" && draftRef.current.status !== "scheduled") saveTimer.current = setTimeout(autosave, 1500);
  }, [autosave, slugTouched]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (saveState === "dirty" || saveState === "saving") e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveState]);

  // autosize title + summary
  useEffect(() => {
    for (const el of [titleRef.current, summaryRef.current]) if (el) { el.style.height = "auto"; el.style.height = el.scrollHeight + "px"; }
  }, [draft.title, draft.subtitle]);

  /** Images (cover + inline) without alt text. Publishing is blocked until they're fixed (admins may override). */
  const altProblems = (): AltProblem | null => {
    const cover = !!draftRef.current.coverImage && !draftRef.current.coverAlt.trim();
    const images = editor ? imagesMissingAlt(editor.state.doc) : [];
    return cover || images.length ? { cover, images } : null;
  };

  const saveDraft = async () => {
    clearTimeout(saveTimer.current);
    setBusy("draft"); setSaveState("saving");
    const isPublished = draftRef.current.status === "published";
    const { ok, status, res } = await queue(() => send(isPublished ? "publish" : "draft"));
    setBusy("");
    if (status === 422 && res.error === "originality") { setBlocked({ score: res.score, threshold: res.threshold }); setSaveState("dirty"); return; }
    if (status === 422 && res.error === "alt") { setAltBlocked(altProblems() ?? { cover: !!res.cover, images: [] }); setSaveState("dirty"); return; }
    if (!ok) { setSaveState("error"); flash(res.error ?? "Couldn't save"); return; }
    flash(isPublished ? "Changes are live" : draftRef.current.status === "scheduled" ? "Saved — still scheduled" : "Draft saved");
  };

  // ⌘S / Ctrl+S saves
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); saveDraft(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const focusImage = useCallback((pos: number) => {
    if (!editor) return;
    editor.chain().setNodeSelection(pos).run();
    (editor.view.nodeDOM(pos) as HTMLElement | null)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [editor]);
  const focusCover = useCallback(() => {
    setSideOpen(true); setTab("document"); setCoverSignal((n) => n + 1);
    document.getElementById("cover-figure")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  const publish = async (skipPlagiarism = false, skipAlt = false) => {
    setTouched(true);
    if (!draftRef.current.title.trim()) { flash("A title is required."); titleRef.current?.focus(); return; }
    const missing = skipAlt ? null : altProblems();
    if (missing) { setAltBlocked(missing); return; }
    clearTimeout(saveTimer.current);
    setBusy("publish"); setBlocked(null); setAltBlocked(null);
    const { ok, status, res } = await queue(() => send("publish", { skipPlagiarism, skipAlt }));
    setBusy("");
    if (status === 422 && res.error === "alt") { setAltBlocked(altProblems() ?? { cover: !!res.cover, images: [] }); return; }
    if (status === 422 && res.error === "originality") {
      setBlocked({ score: res.score, threshold: res.threshold });
      const r = { score: res.score, matches: res.matches, provider: "publish check", words: 999, threshold: res.threshold } as PlagResult;
      setPlag(r);
      editor?.view.dispatch(editor.state.tr.setMeta(plagKey, r.matches.map((m) => m.sentence)));
      return;
    }
    if (!ok) { flash(res.error ?? "Couldn't publish"); return; }
    flash(draft.status === "published" ? "Changes are live" : "Published!");
  };

  const docAction = async (a: "schedule" | "unschedule" | "unpublish", when?: string) => {
    setBusy(a);
    if (a === "schedule") {
      if (!draftRef.current.title.trim()) { setTouched(true); setBusy(""); flash("A title is required."); return; }
      const missing = altProblems();
      if (missing) { setAltBlocked(missing); setBusy(""); return; }
      const { ok, status, res } = await queue(() => send("schedule", { scheduledAt: when }));
      if (status === 422 && res.error === "alt") setAltBlocked(altProblems());
      else if (status === 422) setBlocked({ score: res.score, threshold: res.threshold });
      else if (ok) { setDraft((d) => ({ ...d, scheduledAt: when ?? null })); flash("Scheduled"); }
      else flash(res.error ?? "Couldn't schedule");
    } else {
      const id = draftRef.current.id;
      if (id) {
        await fetch("/api/admin/posts/bulk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: [id], action: a === "unpublish" ? "unpublish" : "draft" }) });
        setDraft((d) => ({ ...d, status: a === "unpublish" ? "unpublished" : "draft", scheduledAt: null }));
        flash(a === "unpublish" ? "Unpublished" : "Schedule cancelled");
      }
    }
    setBusy("");
  };

  /** Opens another article in the editor; asks first when there are unsaved changes (the page used to reload and the browser asked). */
  const leaveTo = (href: string) => {
    if ((saveState === "dirty" || saveState === "saving") && !window.confirm("You have unsaved changes. Leave this article anyway?")) return;
    router.push(href);
  };

  const menuAction = async (a: "duplicate" | "trash") => {
    setMenu(false);
    const id = draftRef.current.id;
    if (!id) return;
    if (a === "trash" && !window.confirm("Move this article to trash?")) return;
    const r = await fetch("/api/admin/posts/bulk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: [id], action: a }) });
    const d = await r.json();
    if (a === "trash") router.push("/admin/articles?tab=deleted");
    else if (d.created?.[0]) leaveTo(`/admin/articles/${d.created[0]}`);
  };

  // ---------- plagiarism ----------
  const runCheck = useCallback(async (): Promise<PlagResult | null> => {
    if (!editor) return null;
    const r = await fetch("/api/plagiarism/check", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: editor.getHTML(), language: draftRef.current.locale, postId: draftRef.current.id }) });
    if (!r.ok) { flash((await r.json().catch(() => ({}))).error ?? "Check failed"); return null; }
    const res = (await r.json()) as PlagResult;
    setPlag(res);
    editor.view.dispatch(editor.state.tr.setMeta(plagKey, res.matches.map((m) => m.sentence)));
    return res;
  }, [editor, flash]);

  const fixPlagiarism = useCallback(async (res: PlagResult) => {
    if (!editor || !res.matches.length) return null;
    const sentences = res.matches.map((m) => m.sentence);
    const r = await fetch("/api/plagiarism/fix", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sentences, language: draftRef.current.locale, context: draftRef.current.title }) });
    if (!r.ok) return null;
    const { rewrites } = (await r.json()) as { rewrites: { original: string; rewritten: string }[] };
    const ranges = findRanges(editor.state.doc, sentences).sort((a, b) => b.from - a.from);
    let c = editor.chain();
    for (const range of ranges) {
      const rw = rewrites.find((x) => x.original === range.sentence)?.rewritten;
      if (rw) c = c.insertContentAt({ from: range.from, to: range.to }, rw);
    }
    c.run();
    editor.view.dispatch(editor.state.tr.setMeta(plagKey, []));
    setBlocked(null);
    return runCheck();
  }, [editor, runCheck]);

  // ---------- images ----------
  const onPicked = (img: PickedImage, target: "inline" | "cover" | "replace") => {
    if (target === "cover") update({ coverImage: img.url, coverAlt: img.alt ?? "", coverCredit: img.creditHtml ?? null });
    else if (target === "replace" && editor && picker?.pos !== undefined) {
      const pos = picker.pos;
      const node = editor.state.doc.nodeAt(pos);
      if (node?.type.name === "image") {
        editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, src: img.url, alt: img.alt ?? "", caption: img.caption || node.attrs.caption || "" }));
        update({ content: editor.getHTML() });
      }
    } else if (editor) {
      // the photo credit goes in its own paragraph under the figure (links to the photographer, as the stock licences ask)
      const credit = img.creditHtml ? `<p>${img.creditHtml}</p>` : "";
      const caption = img.caption ? `<figcaption>${esc(img.caption)}</figcaption>` : "";
      editor.chain().focus().insertContent(`<figure><img src="${esc(img.url)}" alt="${esc(img.alt ?? "")}">${caption}</figure>${credit}`).run();
    }
    setPicker(null);
    setAltBlocked(null);
  };

  const onInsert = (a: InsertAction) => {
    if (a === "image") setPicker({ mode: "inline", tab: "stock" });
    else if (a === "ai-image") setPicker({ mode: "inline", tab: "ai" });
    else if (a === "ai-write") { setSideOpen(true); setTab("enrich"); }
    else if (a === "image-link") setPicker({ mode: "inline", tab: "link" });
  };

  const words = wordCount(draft.content);
  const seo = seoScore(draft);
  const titleMissing = touched && !draft.title.trim();
  const statusLine = saveState === "saving" ? "Saving…" : saveState === "dirty" ? (live ? "Unsaved changes" : "Editing…")
    : saveState === "error" ? "Couldn't save — retrying on next change" : savedAt ? `Saved ${savedAt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" })}` : "New article";
  const liveUrl = `/${draft.locale}/@${draft.authorUsername}/${draft.slug}`;

  return (
    <div className="min-h-screen bg-paper">
      {/* ---------- top bar ---------- */}
      <header className="sticky top-0 z-30 flex h-[68px] items-center gap-3 border-b border-black/[0.06] bg-[#ffffff] px-3 backdrop-blur sm:px-5">
        <Link href="/admin/articles" className="rounded-lg p-2 text-ink-soft hover:bg-black/5" aria-label="Back to articles"><ArrowLeft size={20} /></Link>
        <div className="min-w-0">
          <p className="truncate text-[16px]">{draft.title || "Untitled article"}</p>
          <p className="flex items-center gap-1.5 text-sm text-ink-soft">
            <span className={cn("h-2 w-2 rounded-full", saveState === "error" ? "bg-red-500" : saveState === "dirty" ? "bg-amber-400" : "bg-brand-green")} /> {statusLine}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <span className="hidden md:inline-flex"><StatusChip status={draft.status} /></span>
          <IconBtn label="Undo" onClick={() => editor?.chain().focus().undo().run()} disabled={!editor?.can().undo()}><Undo2 size={19} /></IconBtn>
          <IconBtn label="Redo" onClick={() => editor?.chain().focus().redo().run()} disabled={!editor?.can().redo()}><Redo2 size={19} /></IconBtn>
          <IconBtn label="Preview" onClick={() => setPreview(true)}><Eye size={19} /></IconBtn>
          <IconBtn label="Toggle side panel" active={sideOpen} onClick={() => setSideOpen((v) => !v)}><PanelRight size={19} /></IconBtn>
          <div className="relative">
            <IconBtn label="More" onClick={() => setMenu((v) => !v)}><MoreHorizontal size={19} /></IconBtn>
            {menu && (
              <div className="absolute right-0 top-11 z-40 w-56 rounded-xl border border-black/[0.08] bg-white p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.12)]" onMouseLeave={() => setMenu(false)}>
                {draft.status === "published" && <a href={liveUrl} target="_blank" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-black/[0.04]"><ExternalLink size={16} /> View live</a>}
                {draft.id && draft.status !== "published" && <a href={liveUrl} target="_blank" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-black/[0.04]"><Eye size={16} /> Open draft on site</a>}
                <button onClick={() => { navigator.clipboard.writeText(window.location.origin + liveUrl); setMenu(false); flash("Link copied"); }} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-black/[0.04]"><Link2 size={16} /> Copy article link</button>
                <button onClick={() => menuAction("duplicate")} disabled={!draft.id} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-black/[0.04] disabled:opacity-40"><Copy size={16} /> Duplicate</button>
                <button onClick={() => menuAction("trash")} disabled={!draft.id} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-40"><Trash2 size={16} /> Move to trash</button>
              </div>
            )}
          </div>
          {draft.status !== "published" && (
            <button onClick={saveDraft} disabled={!!busy} className="hidden rounded-full bg-black/[0.06] px-4 py-2 text-[15px] hover:bg-black/[0.09] disabled:opacity-50 sm:block">
              {busy === "draft" ? <Loader2 size={16} className="animate-spin" /> : "Save draft"}
            </button>
          )}
          <button onClick={() => (draft.status === "published" ? saveDraft() : publish())} disabled={!!busy}
            className="flex items-center gap-2 rounded-full bg-[#4E6B44] px-4 py-2 text-[15px] text-white hover:bg-[#3A5233] disabled:opacity-60">
            {busy === "publish" || (busy === "draft" && draft.status === "published") ? <Loader2 size={16} className="animate-spin" /> : <Rocket size={16} />}
            {draft.status === "published" ? "Update" : draft.status === "scheduled" ? "Publish now" : "Publish"}
          </button>
        </div>
      </header>

      {blocked && (
        <div className="flex flex-wrap items-center gap-3 border-b border-red-100 bg-red-50 px-5 py-3 text-sm text-red-800">
          <AlertTriangle size={18} /> Originality is {blocked.score}% — below the {blocked.threshold}% minimum. Flagged sentences are highlighted.
          <button onClick={() => { setSideOpen(true); setTab("seo"); }} className="underline">Fix in SEO tab</button>
          {isAdmin && <button onClick={() => publish(true)} className="underline">Publish anyway (admin)</button>}
          <button onClick={() => setBlocked(null)} className="ml-auto" aria-label="Dismiss"><X size={16} /></button>
        </div>
      )}

      {altBlocked && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-amber/40 bg-amber-soft px-5 py-3 text-sm text-[#5C3D0E]" role="alert">
          <ImageOff size={18} aria-hidden />
          <span>
            Every image needs alt text before publishing:{" "}
            {altBlocked.cover && <>the cover image{altBlocked.images.length ? " and " : ""}</>}
            {altBlocked.images.length > 0 && <>{altBlocked.images.length} inline image{altBlocked.images.length === 1 ? "" : "s"}</>}.
          </span>
          {altBlocked.cover && <button onClick={focusCover} className="underline">Fix cover</button>}
          {altBlocked.images.map((im) => <button key={im.pos} onClick={() => focusImage(im.pos)} className="underline">Image {im.index}</button>)}
          {isAdmin && <button onClick={() => { setAltBlocked(null); publish(false, true); }} className="underline">Publish anyway (admin)</button>}
          <button onClick={() => setAltBlocked(null)} className="ml-auto" aria-label="Dismiss"><X size={16} /></button>
        </div>
      )}

      <div className="flex">
        {/* ---------- canvas ---------- */}
        <div className="min-w-0 flex-1 pb-24">
          <div className="editor mx-auto max-w-[840px] px-5 pt-8 sm:px-10">
            {/* cover */}
            {draft.coverImage ? (
              <figure id="cover-figure" className="group relative scroll-mt-28">
                <img src={draft.coverImage} alt={draft.coverAlt} className="aspect-[2/1] w-full rounded-2xl object-cover" />
                {!draft.coverAlt.trim() && (
                  <button onClick={focusCover} className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-amber px-2.5 py-1 text-[12px] text-[#2F3A2C] shadow">
                    <AlertTriangle size={13} aria-hidden /> Alt missing
                  </button>
                )}
                <div className="absolute right-3 top-3 flex gap-2 opacity-0 transition group-hover:opacity-100">
                  <button onClick={() => setPicker({ mode: "cover", tab: "stock" })} className="rounded-full bg-white/95 px-3 py-1.5 text-sm shadow">Change</button>
                  <button onClick={() => update({ coverImage: null, coverAlt: "", coverCredit: null })} className="rounded-full bg-white/95 p-1.5 shadow" aria-label="Remove cover"><X size={16} /></button>
                </div>
                {draft.coverCredit && <figcaption className="mt-2 text-center text-sm text-ink-soft" dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(draft.coverCredit) }} />}
              </figure>
            ) : (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-black/[0.15] px-6 py-12 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-black/[0.05]"><ImagePlus size={24} strokeWidth={1.5} /></span>
                <p className="mt-4 text-[17px]">Add a cover image</p>
                <p className="mt-1 max-w-sm text-[15px] text-ink-soft">It appears at the top of the article and when it&apos;s shared.</p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button onClick={() => setPicker({ mode: "cover", tab: "stock" })} className="flex items-center gap-2 rounded-full bg-green px-4 py-2 text-[15px] text-cream hover:bg-green-dark"><ImagePlus size={17} /> Choose image</button>
                  <button onClick={() => setPicker({ mode: "cover", tab: "link" })} className="flex items-center gap-2 rounded-full bg-black/[0.05] px-4 py-2 text-[15px] hover:bg-black/[0.08]"><Link2 size={17} /> Use a link</button>
                </div>
              </div>
            )}

            {/* title / slug / summary */}
            <textarea ref={titleRef} value={draft.title} rows={1} placeholder="Title" aria-label="Title" aria-invalid={titleMissing}
              onChange={(e) => update({ title: e.target.value.replace(/\n/g, "") })} onBlur={() => setTouched(true)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); summaryRef.current?.focus(); } }}
              className={cn("title-input admin-field--title mt-10 w-full resize-none overflow-hidden text-[40px] leading-[1.15] tracking-[-0.02em] outline-none sm:text-[48px]",
                titleMissing && "border-l-2 border-red-500 pl-3")} />
            {titleMissing && <p className="mt-1 text-[15px] text-red-600">A title is required.</p>}
            <div className="mt-3 flex items-center text-[16px] text-ink-soft">
              <span className="shrink-0">{siteHost}/{draft.locale}/@{draft.authorUsername}/</span>
              <input value={draft.slug} placeholder="your-article-link" aria-label="Article link"
                onChange={(e) => { setSlugTouched(true); update({ slug: slugify(e.target.value).slice(0, 100) || "" }); }}
                className="admin-field-unstyled min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-soft" />
            </div>
            <textarea ref={summaryRef} value={draft.subtitle} rows={1} placeholder="Add a short summary…" aria-label="Summary" maxLength={300}
              onChange={(e) => update({ subtitle: e.target.value.replace(/\n/g, " ") })}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); editor?.commands.focus("start"); } }}
              className="title-input admin-field--summary mt-8 w-full resize-none overflow-hidden text-[22px] leading-snug text-ink-soft outline-none" />

            {/* toolbar + writing area */}
            <RichTextEditor className="mt-8">
              {editor && (
                <div className="sticky top-[76px] z-20">
                  <Toolbar editor={editor} onInsert={onInsert} />
                </div>
              )}
              <EditorContent editor={editor} className="mt-5" />
            </RichTextEditor>
            {editor && <SlashMenu editor={editor} onInsert={onInsert} />}
          </div>
        </div>

        {/* ---------- right sidebar ---------- */}
        {sideOpen && editor && (
          <aside className="fixed inset-0 top-[68px] z-30 w-full border-l border-black/[0.06] bg-[#ffffff] lg:sticky lg:top-[68px] lg:z-10 lg:h-[calc(100vh-68px)] lg:w-[420px] lg:shrink-0">
            <button onClick={() => setSideOpen(false)} className="absolute right-3 top-3 z-10 rounded-full bg-white p-1.5 shadow lg:hidden" aria-label="Close panel"><X size={18} /></button>
            <Sidebar tab={tab} setTab={setTab} editor={editor} draft={draft} update={update} save={async () => { await queue(() => send("autosave")); }}
              publications={publications} isAdmin={isAdmin} onAction={docAction} busy={busy} plag={plag} runCheck={runCheck} fixPlagiarism={fixPlagiarism}
              categories={categories} onCategoryCreated={(c) => setCategories((l) => [...l, c])} onFocusImage={focusImage} onFocusCover={focusCover} coverSignal={coverSignal}
              selection={selection} onPickCover={() => setPicker({ mode: "cover", tab: "stock" })}
              onRestore={(r) => { editor.commands.setContent(r.content); update({ title: r.title, subtitle: r.subtitle ?? "", content: editor.getHTML() }); flash("Version restored — save to keep it"); }}
              onOpenTranslation={(id) => leaveTo(`/admin/articles/${id}`)} />
          </aside>
        )}
      </div>

      {/* ---------- footer ---------- */}
      <footer className={cn("fixed bottom-0 left-0 z-20 flex h-10 items-center gap-2 border-t border-black/[0.06] bg-paper px-5 text-[14px] text-ink-soft", sideOpen ? "right-0 lg:right-[420px]" : "right-0")}>
        {words} words · {Math.max(words ? 1 : 0, Math.round(words / 220))} min read ·
        <button onClick={() => { setSideOpen(true); setTab("seo"); }} className="hover:text-ink">SEO <b className={seo >= 70 ? "text-[#167A3A]" : seo >= 40 ? "text-[#B45309]" : "text-[#C2272D]"}>{seo}</b></button>
        {plag && <> · <span>Originality <b className={plag.score >= plag.threshold ? "text-[#167A3A]" : "text-[#C2272D]"}>{plag.score}%</b></span></>}
      </footer>

      {picker && (
        <ImagePicker mode={picker.mode} initialTab={picker.tab} onClose={() => setPicker(null)} onPick={onPicked}
          defaultQuery={draft.focusKeyword || draft.title.split(/\s+/).slice(0, 4).join(" ")} article={{ title: draft.title, subtitle: draft.subtitle, locale: draft.locale }} />
      )}
      {preview && <PreviewModal draft={draft} categoryName={categories.find((c) => c.id === draft.categoryId)?.name ?? null} html={editor?.getHTML() ?? ""} onClose={() => setPreview(false)} />}
      {toast && <div className="fixed bottom-14 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-sm text-white shadow-lg">{toast}</div>}
    </div>
  );
}

function IconBtn({ children, onClick, label, disabled, active }: { children: React.ReactNode; onClick: () => void; label: string; disabled?: boolean; active?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} title={label} aria-label={label} aria-pressed={active}
      className={cn("rounded-lg p-2 text-ink-soft hover:bg-black/5 hover:text-ink disabled:opacity-30", active && "bg-[#E6ECDD] text-[#4E6B44]")}>{children}</button>
  );
}
