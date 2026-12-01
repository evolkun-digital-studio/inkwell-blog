"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { EditorContent, useEditor } from "@tiptap/react";
import { ArrowLeft, ExternalLink, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { RichTextEditor } from "@/components/admin/form-controls";
import { editorExtensions } from "@/components/editor/extensions";
import { Toolbar, type InsertAction } from "@/components/editor/toolbar";
import { ImagePicker, type PickerMode, type PickerTab } from "@/components/editor/image-picker";
import { imagesMissingAlt } from "@/components/editor/figure-image";
import type { PickedImage } from "@/components/editor/types";
import { PAGE_LABEL, PAGE_PATH } from "@/lib/page-keys";
import { Card } from "./shell";

type Lang = "en" | "nl" | "fr";
type Loc = Record<Lang, string>;
type Value = { title: string; text: string };
export type PageData = {
  id: "about" | "privacy-policy" | "disclaimer" | "contact-info";
  title: Loc; intro: Loc; content: Loc; metaTitle: Loc; metaDescription: Loc; values: Record<Lang, Value[]>;
  email: string | null; phone: string | null; address: string | null; mapEmbedUrl: string | null; updatedAt: string;
};

const LANGS: [Lang, string][] = [["en", "English"], ["nl", "Nederlands"], ["fr", "Français"]];
const input = "w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-[15px] outline-none placeholder:text-ink-faint focus:border-green";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function Counter({ n, max, warn }: { n: number; max: number; warn?: number }) {
  return <span className={cn("text-sm tabular-nums", n > max ? "text-[#B42318]" : warn && n > warn ? "text-[#8A5A14]" : "text-ink-soft")}>{n}/{max}</span>;
}

export function PageEditor({ initial }: { initial: PageData }) {
  const [p, setP] = useState<PageData>(initial);
  const [lang, setLang] = useState<Lang>("en");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [picker, setPicker] = useState<null | { mode: PickerMode; tab: PickerTab; pos?: number }>(null);
  const langRef = useRef<Lang>("en");
  const replaceRef = useRef<(pos: number) => void>(() => {});
  replaceRef.current = (pos) => setPicker({ mode: "replace", tab: "stock", pos });

  const editor = useEditor({
    immediatelyRender: false,
    extensions: editorExtensions({ placeholder: "Write the page…", onReplaceImage: (pos) => replaceRef.current(pos) }),
    content: initial.content.en,
    editorProps: { attributes: { class: "article-body", "aria-label": "Page content" } },
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      setP((x) => ({ ...x, content: { ...x.content, [langRef.current]: html === "<p></p>" ? "" : html } }));
      setDirty(true);
    },
  });

  const switchLang = (l: Lang) => {
    langRef.current = l;
    setLang(l);
    editor?.commands.setContent(p.content[l] || "", { emitUpdate: false });
  };

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = <K extends keyof PageData>(k: K, v: PageData[K]) => { setP((x) => ({ ...x, [k]: v })); setDirty(true); };
  const setLoc = (k: "title" | "intro" | "metaTitle" | "metaDescription", v: string) => set(k, { ...p[k], [lang]: v });
  const values = p.values[lang] ?? [];
  const setValues = (v: Value[]) => set("values", { ...p.values, [lang]: v });

  const save = async () => {
    if (editor && imagesMissingAlt(editor.state.doc).length) { setMsg({ tone: "err", text: "Every image needs alt text — click the amber “Alt missing” badge to add it." }); return; }
    setBusy(true); setMsg(null);
    const r = await fetch("/api/admin/pages", { method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: p.id, title: p.title, intro: p.intro, content: p.content, metaTitle: p.metaTitle, metaDescription: p.metaDescription,
        values: p.id === "about" ? p.values : undefined, email: p.email ?? "", phone: p.phone, address: p.address, mapEmbedUrl: p.mapEmbedUrl }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg({ tone: "err", text: d.error ?? "Couldn't save" }); return; }
    setP((x) => ({ ...x, updatedAt: d.updatedAt }));
    setDirty(false);
    setMsg({ tone: "ok", text: "Saved — live on the website" });
    setTimeout(() => setMsg(null), 3000);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); } };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const onInsert = (a: InsertAction) => {
    if (a === "image") setPicker({ mode: "inline", tab: "stock" });
    else if (a === "ai-image") setPicker({ mode: "inline", tab: "ai" });
    else if (a === "image-link") setPicker({ mode: "inline", tab: "link" });
  };
  const onPicked = (img: PickedImage, target: "inline" | "cover" | "replace") => {
    if (!editor) return;
    if (target === "replace" && picker?.pos !== undefined) {
      const node = editor.state.doc.nodeAt(picker.pos);
      if (node?.type.name === "image") editor.view.dispatch(editor.state.tr.setNodeMarkup(picker.pos, undefined, { ...node.attrs, src: img.url, alt: img.alt, caption: img.caption || node.attrs.caption }));
    } else {
      const caption = img.caption ? `<figcaption>${esc(img.caption)}</figcaption>` : "";
      editor.chain().focus().insertContent(`<figure><img src="${esc(img.url)}" alt="${esc(img.alt)}">${caption}</figure>${img.creditHtml ? `<p>${img.creditHtml}</p>` : ""}`).run();
    }
    setPicker(null);
  };

  const updated = new Date(p.updatedAt);
  const missing = (l: Lang) => !p.title[l].trim() || !p.content[l].replace(/<[^>]+>/g, "").trim();

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/pages" className="tap -ml-3 rounded-full text-ink-soft hover:text-ink" aria-label="Back to pages"><ArrowLeft size={20} /></Link>
        <div className="min-w-0">
          <h2 className="text-[38px] leading-tight">{PAGE_LABEL[p.id]}</h2>
          <p className="text-[14px] text-ink-soft">Last updated <time dateTime={p.updatedAt}>{updated.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</time> · set automatically when you save</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <a href={`/${lang}${PAGE_PATH[p.id]}`} target="_blank" className="flex items-center gap-2 rounded-full border border-line px-4 py-2 text-[15px] hover:bg-black/[0.03]"><ExternalLink size={16} /> View</a>
          <button onClick={save} disabled={busy} className="flex items-center gap-2 rounded-full bg-green px-5 py-2 text-[15px] text-cream hover:bg-green-dark disabled:opacity-60">
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} {dirty ? "Save" : "Saved"}
          </button>
        </div>
      </div>
      {msg && <p role={msg.tone === "err" ? "alert" : "status"} className={cn("mt-4 rounded-xl px-4 py-2.5 text-sm", msg.tone === "ok" ? "bg-green-tint text-green-dark" : "bg-[#FDECEC] text-[#8A1C14]")}>{msg.text}</p>}

      <div className="mt-6 inline-flex rounded-xl bg-cream-2 p-1 text-[15px]" role="tablist" aria-label="Language">
        {LANGS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={lang === k} onClick={() => switchLang(k)} className={cn("rounded-lg px-4 py-1.5", lang === k ? "bg-white text-green shadow-sm" : "text-ink-soft")}>
            {l}{missing(k) && <span className="ml-1.5 text-amber" title="Not filled in yet — falls back to English">•</span>}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <label className="block"><span className="mb-1.5 flex justify-between text-[15px]">Title <Counter n={p.title[lang].length} max={160} /></span>
              <input value={p.title[lang]} maxLength={160} onChange={(e) => setLoc("title", e.target.value)} className={cn(input, "text-[20px] tracking-[-0.015em]")} /></label>
            <label className="block"><span className="mb-1.5 flex justify-between text-[15px]">{p.id === "about" ? "Hero text" : "Intro"} <Counter n={p.intro[lang].length} max={400} /></span>
              <textarea rows={2} value={p.intro[lang]} maxLength={400} onChange={(e) => setLoc("intro", e.target.value)} className={input} /></label>
          </Card>

          <Card className="editor p-4 sm:p-6">
            <p className="mb-3 text-[15px]">{p.id === "about" ? "Mission text" : p.id === "contact-info" ? "Text next to the form" : "Content"} <span className="text-ink-soft">· headings (H2/H3) build the table of contents automatically</span></p>
            <RichTextEditor>
              {editor && <div className="sticky top-[72px] z-10"><Toolbar editor={editor} onInsert={onInsert} /></div>}
              <EditorContent editor={editor} className="mt-5 [&_.ProseMirror]:min-h-[320px]" />
            </RichTextEditor>
          </Card>

          {p.id === "about" && (
            <Card className="p-6">
              <div className="flex items-center justify-between">
                <p className="text-[17px]">Values <span className="text-ink-soft">({LANGS.find(([k]) => k === lang)![1]})</span></p>
                <button onClick={() => setValues([...values, { title: "", text: "" }])} disabled={values.length >= 8} className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm hover:border-green disabled:opacity-40"><Plus size={15} /> Add value</button>
              </div>
              <ul className="mt-4 space-y-3">
                {values.map((v, i) => (
                  <li key={i} className="grid gap-2 rounded-xl border border-line bg-white p-3 sm:grid-cols-[200px_1fr_auto]">
                    <input aria-label={`Value ${i + 1} title`} value={v.title} maxLength={80} placeholder="Title" onChange={(e) => setValues(values.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} className={input} />
                    <input aria-label={`Value ${i + 1} text`} value={v.text} maxLength={300} placeholder="One sentence" onChange={(e) => setValues(values.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} className={input} />
                    <button onClick={() => setValues(values.filter((_, j) => j !== i))} className="tap text-ink-soft hover:text-[#B42318]" aria-label={`Remove value ${i + 1}`}><Trash2 size={16} /></button>
                  </li>
                ))}
                {!values.length && <li className="text-[15px] text-ink-soft">No values in this language yet (the English ones are shown instead).</li>}
              </ul>
              <p className="mt-3 text-[13px] text-ink-soft">The team grid is built automatically from admins and sub-admins who have a bio (Admin → Team / My account).</p>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card className="space-y-4 p-6">
            <p className="text-[17px]">Search &amp; sharing</p>
            <label className="block"><span className="mb-1.5 flex justify-between text-[15px]">Meta title <Counter n={p.metaTitle[lang].length} max={70} warn={60} /></span>
              <input value={p.metaTitle[lang]} maxLength={70} onChange={(e) => setLoc("metaTitle", e.target.value)} placeholder={p.title[lang]} className={input} /></label>
            <label className="block"><span className="mb-1.5 flex justify-between text-[15px]">Meta description <Counter n={p.metaDescription[lang].length} max={170} warn={160} /></span>
              <textarea rows={4} value={p.metaDescription[lang]} maxLength={170} onChange={(e) => setLoc("metaDescription", e.target.value)} placeholder={p.intro[lang]} className={input} /></label>
            <div className="rounded-xl border border-line bg-white p-4">
              <p className="truncate text-xs text-[#4D5156]">{typeof window !== "undefined" ? window.location.host : ""} › {lang} › {PAGE_PATH[p.id].slice(1)}</p>
              <p className="mt-1 line-clamp-1 text-[18px] text-[#1A0DAB]">{p.metaTitle[lang] || p.title[lang] || "Untitled"}</p>
              <p className="mt-1 line-clamp-2 text-[13px] leading-5 text-[#4D5156]">{p.metaDescription[lang] || p.intro[lang]}</p>
            </div>
          </Card>

          {p.id === "contact-info" && (
            <Card className="space-y-4 p-6">
              <p className="text-[17px]">Contact details <span className="text-ink-soft">(all languages)</span></p>
              <label className="block"><span className="mb-1.5 block text-[15px]">Email</span>
                <input type="email" value={p.email ?? ""} onChange={(e) => set("email", e.target.value)} className={input} />
                <span className="mt-1 block text-[13px] text-ink-soft">Shown on the contact page. Also receives form messages when RESEND_API_KEY is set (unless CONTACT_TO_EMAIL is).</span></label>
              <label className="block"><span className="mb-1.5 block text-[15px]">Phone</span>
                <input value={p.phone ?? ""} maxLength={40} onChange={(e) => set("phone", e.target.value)} className={input} /></label>
              <label className="block"><span className="mb-1.5 block text-[15px]">Address</span>
                <textarea rows={3} value={p.address ?? ""} maxLength={300} onChange={(e) => set("address", e.target.value)} className={input} /></label>
              <label className="block"><span className="mb-1.5 block text-[15px]">Map embed <span className="text-ink-soft">(optional)</span></span>
                <input value={p.mapEmbedUrl ?? ""} onChange={(e) => set("mapEmbedUrl", e.target.value)} placeholder="https://www.google.com/maps/embed?pb=…" className={input} />
                <span className="mt-1 block text-[13px] text-ink-soft">Paste the embed link (or the whole &lt;iframe&gt;) from Google Maps, OpenStreetMap or Apple Maps.</span></label>
            </Card>
          )}
        </div>
      </div>

      {picker && (
        <ImagePicker mode={picker.mode} initialTab={picker.tab} onClose={() => setPicker(null)} onPick={onPicked}
          defaultQuery={p.title.en} article={{ title: p.title[lang], subtitle: p.intro[lang], locale: lang }} />
      )}
    </div>
  );
}
