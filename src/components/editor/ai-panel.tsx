"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { Editor } from "@tiptap/react";
import { marked } from "marked";
import { ArrowRight, Languages, Loader2, Sparkles, Square, Wand2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { sanitizeRichHtml } from "@/lib/sanitize-html";
import { LANG_LABEL, type Draft, type Lang, type PlagResult } from "./types";

type Props = {
  editor: Editor; draft: Draft; update: (p: Partial<Draft>) => void; selection: string; save: () => Promise<void>;
  runCheck: () => Promise<PlagResult | null>; fixPlagiarism: (r: PlagResult) => Promise<PlagResult | null>;
  onOpenTranslation: (id: string) => void;
};

type Tab = "write" | "edit" | "translate";

export function AIPanel(props: Props) {
  const t = useTranslations("ai");
  const [tab, setTab] = useState<Tab>("write");
  const [provider, setProvider] = useState<string | null>(null);
  const [usage, setUsage] = useState(0);
  // a longer selection switches to the Edit tab
  const [seenSelection, setSeenSelection] = useState(props.selection);
  if (seenSelection !== props.selection) {
    setSeenSelection(props.selection);
    if (props.selection && props.selection.length > 20) setTab("edit");
  }
  const bump = (p?: string | null) => { setUsage((n) => n + 1); if (p) setProvider(p); };

  return (
    <div className="pb-6">
      {provider === "demo" && <p className="mt-3 rounded-md bg-[#FFF8E6] px-3 py-2 text-xs leading-5 text-[#7A5B00]">{t("demoMode")}</p>}
      <div className="mt-1 grid grid-cols-3 rounded-full bg-[#F2F2F2] p-1 text-sm">
        {(["write", "edit", "translate"] as Tab[]).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={cn("rounded-full py-1.5", tab === k ? "bg-white shadow-sm" : "text-ink-soft")}>
            {t(`tab${k[0].toUpperCase()}${k.slice(1)}` as "tabWrite")}
          </button>
        ))}
      </div>
      <div className="mt-6">
        {tab === "write" && <WriteTab {...props} bump={bump} />}
        {tab === "edit" && <EditTab {...props} bump={bump} />}
        {tab === "translate" && <TranslateTab {...props} bump={bump} />}
      </div>
      <p className="mt-8 text-xs text-ink-faint">{t("usage", { n: usage })}</p>
    </div>
  );
}

type Bump = { bump: (p?: string | null) => void };

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block"><span className="mb-1.5 block text-xs uppercase tracking-wide text-ink-soft">{label}</span>{children}</label>
);
const inputCls = "w-full rounded-md border border-line bg-white px-3 py-2 text-sm outline-none focus:border-ink";
const primary = "flex w-full items-center justify-center gap-2 rounded-full bg-ink py-2.5 text-sm text-white hover:bg-black disabled:opacity-40";
const secondary = "flex w-full items-center justify-center gap-2 rounded-full border border-ink py-2.5 text-sm hover:bg-[#F9F9F9] disabled:opacity-40";

/* ---------------- Write ---------------- */
function WriteTab({ editor, draft, update, runCheck, fixPlagiarism, save, bump }: Props & Bump) {
  const t = useTranslations("ai");
  const [f, setF] = useState({ topic: draft.title, keyword: "", tone: "professional", length: "1000", audience: "" });
  const [outline, setOutline] = useState("");
  const [ensure, setEnsure] = useState(true);
  const [busy, setBusy] = useState<null | "article" | "outline" | "plag">(null);
  const [err, setErr] = useState("");
  const abort = useRef<AbortController | null>(null);

  const stream = async (mode: "article" | "outline", useOutline = false) => {
    if (!f.topic.trim()) return;
    if (mode === "article" && editor.getText().trim().length > 20 && !window.confirm(t("replaceConfirm"))) return;
    setErr(""); setBusy(mode);
    abort.current = new AbortController();
    try {
      const r = await fetch("/api/ai/generate", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: abort.current.signal,
        body: JSON.stringify({ mode, ...f, language: draft.locale, outline: useOutline ? outline : undefined }),
      });
      if (!r.ok || !r.body) throw new Error((await r.json().catch(() => ({}))).error ?? t("error"));
      bump(r.headers.get("X-AI-Provider"));
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let acc = "", last = 0;
      const render = (final = false) => {
        if (mode === "outline") { setOutline(acc.trim()); return; }
        const lines = acc.split("\n");
        const ti = lines.findIndex((l) => l.startsWith("# "));
        let body = acc;
        if (ti >= 0) { update({ title: lines[ti].slice(2).trim() }); body = lines.filter((_, i) => i !== ti).join("\n"); }
        const html = sanitizeRichHtml(marked.parse(body, { async: false }) as string);
        editor.commands.setContent(html, { emitUpdate: final });
      };
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        if (Date.now() - last > 120) { render(); last = Date.now(); }
      }
      render(true);
      if (mode === "article") {
        update({ content: editor.getHTML() });
        if (ensure) {
          setBusy("plag");
          let res = await runCheck();
          for (let pass = 0; res && res.matches.length && res.score < res.threshold && pass < 2; pass++) res = await fixPlagiarism(res);
        }
        await save();
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setErr((e as Error).message || t("error"));
    } finally { setBusy(null); }
  };

  return (
    <div className="space-y-4">
      <Field label={t("language")}>
        <div className="flex gap-2">
          {(Object.keys(LANG_LABEL) as Lang[]).map((l) => (
            <button key={l} onClick={() => update({ locale: l })} className={cn("flex-1 rounded-full border py-1.5 text-sm", draft.locale === l ? "border-ink bg-ink text-white" : "border-line text-ink-soft")}>{LANG_LABEL[l]}</button>
          ))}
        </div>
      </Field>
      <Field label={t("topic")}><input className={inputCls} value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} placeholder={t("topicPh")} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("keyword")}><input className={inputCls} value={f.keyword} onChange={(e) => setF({ ...f, keyword: e.target.value })} placeholder={t("keywordPh")} /></Field>
        <Field label={t("audience")}><input className={inputCls} value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value })} placeholder={t("audiencePh")} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("tone")}>
          <select className={inputCls} value={f.tone} onChange={(e) => setF({ ...f, tone: e.target.value })}>
            <option value="professional">{t("toneProfessional")}</option><option value="casual">{t("toneCasual")}</option>
            <option value="storytelling">{t("toneStorytelling")}</option><option value="seo">{t("toneSeo")}</option>
          </select>
        </Field>
        <Field label={t("length")}>
          <select className={inputCls} value={f.length} onChange={(e) => setF({ ...f, length: e.target.value })}>
            {["500", "1000", "1500", "2500"].map((n) => <option key={n} value={n}>{t("words", { n })}</option>)}
          </select>
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ensure} onChange={(e) => setEnsure(e.target.checked)} className="accent-brand-green" /> {t("ensureOriginal")}</label>

      {busy ? (
        <button onClick={() => abort.current?.abort()} className={secondary}><Loader2 size={16} className="animate-spin" /> {busy === "plag" ? "…" : t("generating")} <Square size={12} className="ml-1" /> {t("stop")}</button>
      ) : (
        <div className="space-y-2">
          <button onClick={() => stream("article")} disabled={!f.topic.trim()} className={primary}><Sparkles size={16} /> {t("generateArticle")}</button>
          <button onClick={() => stream("outline")} disabled={!f.topic.trim()} className={secondary}>{t("generateOutline")}</button>
        </div>
      )}

      {outline && (
        <div className="space-y-2 border-t border-line pt-4">
          <Field label={t("outline")}><textarea className={cn(inputCls, "min-h-[150px] font-mono text-[13px]")} value={outline} onChange={(e) => setOutline(e.target.value)} /></Field>
          <button onClick={() => stream("article", true)} disabled={!!busy} className={primary}>{t("writeFromOutline")} <ArrowRight size={16} /></button>
        </div>
      )}
      {err && <p className="text-sm text-red-600">{err}</p>}
    </div>
  );
}

/* ---------------- Edit selection ---------------- */
function EditTab({ editor, draft, selection, bump }: Props & Bump) {
  const t = useTranslations("ai");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState("");
  const [tone, setTone] = useState("friendly");
  const [target, setTarget] = useState<Lang>(draft.locale === "en" ? "nl" : "en");
  const [range, setRange] = useState<{ from: number; to: number } | null>(null);

  const run = async (action: string) => {
    const { from, to } = editor.state.selection;
    if (from === to) return;
    setRange({ from, to }); setBusy(action); setResult("");
    const r = await fetch("/api/ai/transform", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, text: editor.state.doc.textBetween(from, to, "\n"), language: draft.locale, tone, target }),
    });
    setBusy("");
    if (r.ok) { setResult((await r.json()).text); bump(); } else setResult(t("error"));
  };

  const asHtml = (txt: string) => txt.split(/\n{2,}/).map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`).join("");
  const apply = (mode: "replace" | "below") => {
    if (!range) return;
    if (mode === "replace") editor.chain().focus().insertContentAt(range, result.includes("\n\n") ? asHtml(result) : result).run();
    else editor.chain().focus().setTextSelection(range.to).insertContentAt(editor.state.selection.$to.after(), asHtml(result)).run();
    setResult(""); setRange(null);
  };

  const actions: [string, string][] = [["rewrite", t("rewrite")], ["expand", t("expand")], ["shorten", t("shorten")], ["grammar", t("grammar")], ["seo", t("seoFriendly")]];

  return (
    <div className="space-y-4">
      {selection ? (
        <Field label={t("selected")}><p className="max-h-32 overflow-y-auto rounded-md bg-[#F9F9F9] p-3 font-serif text-sm leading-6">{selection}</p></Field>
      ) : (
        <p className="rounded-md bg-[#F9F9F9] p-4 text-sm text-ink-soft">{t("selectText")}</p>
      )}
      <div className="grid grid-cols-2 gap-2">
        {actions.map(([k, label]) => (
          <button key={k} disabled={!selection || !!busy} onClick={() => run(k)} className="flex items-center justify-center gap-1.5 rounded-full border border-line py-2 text-sm hover:border-ink disabled:opacity-40">
            {busy === k ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />} {label}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <select value={tone} onChange={(e) => setTone(e.target.value)} className={cn(inputCls, "flex-1")}>
          {["friendly", "professional", "persuasive", "witty", "formal", "empathetic"].map((x) => <option key={x}>{x}</option>)}
        </select>
        <button disabled={!selection || !!busy} onClick={() => run("tone")} className="rounded-full border border-line px-4 text-sm hover:border-ink disabled:opacity-40">{t("changeTone")}</button>
      </div>
      <div className="flex gap-2">
        <select value={target} onChange={(e) => setTarget(e.target.value as Lang)} className={cn(inputCls, "flex-1")}>
          {(Object.keys(LANG_LABEL) as Lang[]).map((l) => <option key={l} value={l}>{LANG_LABEL[l]}</option>)}
        </select>
        <button disabled={!selection || !!busy} onClick={() => run("translate")} className="rounded-full border border-line px-4 text-sm hover:border-ink disabled:opacity-40">{t("translateSel")}</button>
      </div>
      {result && (
        <div className="space-y-3 rounded-md border border-brand-green/40 bg-brand-highlight/40 p-4">
          <p className="whitespace-pre-line font-serif text-[15px] leading-6">{result}</p>
          <div className="flex gap-2">
            <button onClick={() => apply("replace")} className="flex-1 rounded-full bg-ink py-2 text-sm text-white">{t("apply")}</button>
            <button onClick={() => apply("below")} className="flex-1 rounded-full border border-ink py-2 text-sm">{t("insertBelow")}</button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Translate whole article ---------------- */
function TranslateTab({ editor, draft, update, save, onOpenTranslation, bump }: Props & Bump) {
  const t = useTranslations("ai");
  const [busy, setBusy] = useState<Lang | null>(null);
  const [done, setDone] = useState<Partial<Record<Lang, string>>>({});
  const [err, setErr] = useState("");
  const targets = (Object.keys(LANG_LABEL) as Lang[]).filter((l) => l !== draft.locale);

  const translate = async (target: Lang) => {
    if (!draft.title.trim() && editor.getText().trim().length < 10) return;
    setBusy(target); setErr("");
    try {
      // make sure the source exists and has a translation group
      await save();
      const group = draft.translationGroupId ?? crypto.randomUUID();
      if (!draft.translationGroupId) update({ translationGroupId: group });
      const r = await fetch("/api/ai/translate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: draft.title, subtitle: draft.subtitle, content: editor.getHTML(), source: draft.locale, target }),
      });
      const tr = await r.json();
      if (!r.ok) throw new Error(tr.error);
      bump();
      const s = await fetch("/api/admin/posts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft, id: undefined, action: "draft", title: tr.title, subtitle: tr.subtitle, content: tr.content, slug: "", locale: target,
          translationGroupId: group, publishedAt: null, scheduledAt: null,
        }),
      });
      const saved = await s.json();
      if (!s.ok) throw new Error(saved.error);
      setDone((d) => ({ ...d, [target]: saved.id }));
      await save();
    } catch (e) { setErr((e as Error).message || t("error")); } finally { setBusy(null); }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-ink-soft">{t("translateHint")}</p>
      {targets.map((l) => (
        <div key={l} className="flex items-center gap-3 rounded-md border border-line p-3">
          <Languages size={18} className="text-ink-soft" />
          <span className="flex-1 text-sm">{LANG_LABEL[l]}</span>
          {done[l] ? (
            <button onClick={() => onOpenTranslation(done[l]!)} className="text-sm text-brand-green">{t("openTranslation")} →</button>
          ) : (
            <button onClick={() => translate(l)} disabled={!!busy} className="rounded-full bg-ink px-3 py-1.5 text-sm text-white disabled:opacity-40">
              {busy === l ? <Loader2 size={14} className="animate-spin" /> : t("translateTo", { lang: LANG_LABEL[l] })}
            </button>
          )}
        </div>
      ))}
      {err && <p className="text-sm text-red-600">{err}</p>}
    </div>
  );
}
