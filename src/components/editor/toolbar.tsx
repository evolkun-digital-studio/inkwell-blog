"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, ChevronDown, Code, Code2, Columns3, Heading2, Heading3, Heading4, Image as ImageIcon, Italic,
  Link2, Link2Off, List, ListChecks, ListOrdered, Minus, MoreHorizontal, Palette, Pilcrow, Plus, Quote, RemoveFormatting, Rows3, Sparkles, Strikethrough,
  Subscript as SubIcon, Superscript as SupIcon, Table2, TableCellsMerge, Trash2, Type, Underline, Wand2, SquarePlay as YoutubeIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type InsertAction = "image" | "ai-image" | "image-link" | "ai-write";

function Dropdown({ trigger, children, label, width = 200 }: { trigger: React.ReactNode; children: (close: () => void) => React.ReactNode; label: string; width?: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", c);
    return () => document.removeEventListener("mousedown", c);
  }, []);
  return (
    <div className="relative" ref={ref}>
      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen((v) => !v)} aria-label={label} title={label} aria-expanded={open}
        className="flex h-9 shrink-0 items-center gap-0.5 rounded-lg px-1.5 text-[15px] text-ink hover:bg-black/[0.05]">{trigger}<ChevronDown size={13} className="text-ink-soft" /></button>
      {open && (
        <div className="absolute left-0 top-11 z-40 rounded-xl border border-black/[0.08] bg-white p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.12)]" style={{ width }}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

function Item({ onClick, icon: Icon, children, active, hint }: { onClick: () => void; icon?: typeof Bold; children: React.ReactNode; active?: boolean; hint?: string }) {
  return (
    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={onClick}
      className={cn("flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-black/[0.05]", active && "bg-[#E6ECDD] text-[#4E6B44]")}>
      {Icon && <Icon size={16} />} <span className="flex-1">{children}</span>{hint && <span className="text-xs text-ink-faint">{hint}</span>}
    </button>
  );
}

function Btn({ onClick, active, label, children, disabled }: { onClick: () => void; active?: boolean; label: string; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={onClick} disabled={disabled} title={label} aria-label={label} aria-pressed={active}
      className={cn("flex h-9 w-8 shrink-0 items-center justify-center rounded-lg text-ink hover:bg-black/[0.05] disabled:opacity-30", active && "bg-[#E6ECDD] text-[#4E6B44]")}>{children}</button>
  );
}

const Sep = () => <span className="mx-0.5 h-6 w-px shrink-0 bg-black/[0.08]" />;

const TEXT_COLORS = ["#242424", "#6B6B6B", "#C2272D", "#B45309", "#A16207", "#167A3A", "#4E6B44", "#7C3AED", "#DB2777"];
const HL_COLORS = ["#FEF08A", "#BBF7D0", "#BFDBFE", "#FBCFE8", "#FED7AA", "#E9D5FF"];
const SIZES = [["Small", "15px"], ["Normal", ""], ["Large", "23px"], ["Huge", "30px"]] as const;

export function blockLabel(editor: Editor) {
  if (editor.isActive("heading", { level: 2 })) return "Heading 2";
  if (editor.isActive("heading", { level: 3 })) return "Heading 3";
  if (editor.isActive("heading", { level: 4 })) return "Heading 4";
  if (editor.isActive("codeBlock")) return "Code";
  if (editor.isActive("blockquote")) return "Quote";
  return "Paragraph";
}

export function Toolbar({ editor, onInsert }: { editor: Editor; onInsert: (a: InsertAction) => void }) {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    editor.on("selectionUpdate", f); editor.on("transaction", f);
    return () => { editor.off("selectionUpdate", f); editor.off("transaction", f); };
  }, [editor]);

  const c = () => editor.chain().focus();
  const setLink = () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link URL", prev ?? "https://");
    if (url === null) return;
    if (url === "") c().extendMarkRange("link").unsetLink().run();
    else c().extendMarkRange("link").setLink({ href: url }).run();
  };
  const align = (["left", "center", "right", "justify"] as const).find((a) => editor.isActive({ textAlign: a })) ?? "left";
  const AlignIcon = { left: AlignLeft, center: AlignCenter, right: AlignRight, justify: AlignJustify }[align];

  return (
    <div className="editor-toolbar flex flex-wrap items-center gap-0.5 rounded-2xl border border-black/[0.06] bg-white px-2 py-1.5 shadow-[0_4px_16px_rgba(0,0,0,0.06)]" role="toolbar" aria-label="Formatting">
      <Dropdown label="Block type" width={210} trigger={<span className="min-w-[72px] text-left">{blockLabel(editor)}</span>}>
        {(close) => (
          <>
            <Item icon={Pilcrow} active={editor.isActive("paragraph")} onClick={() => { c().setParagraph().run(); close(); }}>Paragraph</Item>
            <Item icon={Heading2} active={editor.isActive("heading", { level: 2 })} hint="##" onClick={() => { c().toggleHeading({ level: 2 }).run(); close(); }}>Heading 2</Item>
            <Item icon={Heading3} active={editor.isActive("heading", { level: 3 })} hint="###" onClick={() => { c().toggleHeading({ level: 3 }).run(); close(); }}>Heading 3</Item>
            <Item icon={Heading4} active={editor.isActive("heading", { level: 4 })} onClick={() => { c().toggleHeading({ level: 4 }).run(); close(); }}>Heading 4</Item>
            <Item icon={Quote} active={editor.isActive("blockquote")} hint=">" onClick={() => { c().toggleBlockquote().run(); close(); }}>Quote</Item>
            <Item icon={Code2} active={editor.isActive("codeBlock")} hint="```" onClick={() => { c().toggleCodeBlock().run(); close(); }}>Code block</Item>
          </>
        )}
      </Dropdown>
      <Sep />
      <Dropdown label="Text size" width={160} trigger={<Type size={18} />}>
        {(close) => SIZES.map(([l, v]) => (
          <Item key={l} active={(editor.getAttributes("textStyle").fontSize ?? "") === v} onClick={() => { if (v) c().setFontSize(v).run(); else c().unsetFontSize().run(); close(); }}>
            <span style={{ fontSize: v || undefined }}>{l}</span>
          </Item>
        ))}
      </Dropdown>
      <Sep />
      <Btn label="Bold (Ctrl+B)" active={editor.isActive("bold")} onClick={() => c().toggleBold().run()}><Bold size={18} /></Btn>
      <Btn label="Italic (Ctrl+I)" active={editor.isActive("italic")} onClick={() => c().toggleItalic().run()}><Italic size={18} /></Btn>
      <Btn label="Underline (Ctrl+U)" active={editor.isActive("underline")} onClick={() => c().toggleUnderline().run()}><Underline size={18} /></Btn>
      <Btn label="Strikethrough" active={editor.isActive("strike")} onClick={() => c().toggleStrike().run()}><Strikethrough size={18} /></Btn>
      <Sep />
      <Btn label="Link" active={editor.isActive("link")} onClick={setLink}><Link2 size={18} /></Btn>
      <Dropdown label="Colour" width={232} trigger={<Palette size={18} />}>
        {(close) => (
          <div className="p-1.5">
            <p className="mb-2 text-xs text-ink-soft">Text colour</p>
            <div className="grid grid-cols-5 gap-2">
              {TEXT_COLORS.map((col) => <button key={col} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { c().setColor(col).run(); close(); }} className="h-7 w-7 rounded-full border border-black/10" style={{ background: col }} aria-label={`Text ${col}`} />)}
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { c().unsetColor().run(); close(); }} className="h-7 w-7 rounded-full border border-black/10 text-xs" aria-label="Default colour">✕</button>
            </div>
            <p className="mb-2 mt-4 text-xs text-ink-soft">Highlight</p>
            <div className="grid grid-cols-5 gap-2">
              {HL_COLORS.map((col) => <button key={col} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { c().setHighlight({ color: col }).run(); close(); }} className="h-7 w-7 rounded-md border border-black/10" style={{ background: col }} aria-label={`Highlight ${col}`} />)}
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { c().unsetHighlight().run(); close(); }} className="h-7 w-7 rounded-md border border-black/10 text-xs" aria-label="No highlight">✕</button>
            </div>
          </div>
        )}
      </Dropdown>
      <Sep />
      <Dropdown label="Alignment" width={170} trigger={<AlignIcon size={18} />}>
        {(close) => (["left", "center", "right", "justify"] as const).map((a) => {
          const I = { left: AlignLeft, center: AlignCenter, right: AlignRight, justify: AlignJustify }[a];
          return <Item key={a} icon={I} active={align === a} onClick={() => { c().setTextAlign(a).run(); close(); }}>{a[0].toUpperCase() + a.slice(1)}</Item>;
        })}
      </Dropdown>
      <Btn label="Bullet list" active={editor.isActive("bulletList")} onClick={() => c().toggleBulletList().run()}><List size={18} /></Btn>
      <Btn label="Numbered list" active={editor.isActive("orderedList")} onClick={() => c().toggleOrderedList().run()}><ListOrdered size={18} /></Btn>
      <Btn label="Checklist" active={editor.isActive("taskList")} onClick={() => c().toggleTaskList().run()}><ListChecks size={18} /></Btn>
      <Btn label="Quote" active={editor.isActive("blockquote")} onClick={() => c().toggleBlockquote().run()}><Quote size={18} /></Btn>
      <Sep />
      <Dropdown label="Insert" width={240} trigger={<span className="flex items-center gap-1.5"><Plus size={18} /> Insert</span>}>
        {(close) => (
          <>
            <Item icon={ImageIcon} onClick={() => { onInsert("image"); close(); }}>Image (stock / upload)</Item>
            <Item icon={Sparkles} onClick={() => { onInsert("ai-image"); close(); }}>AI-generated image</Item>
            <Item icon={Link2} onClick={() => { onInsert("image-link"); close(); }}>Image from link</Item>
            <Item icon={Table2} onClick={() => { insertTable(editor); close(); }}>Table</Item>
            <Item icon={YoutubeIcon} onClick={() => { insertVideo(editor); close(); }}>YouTube video</Item>
            <Item icon={ListChecks} onClick={() => { c().toggleTaskList().run(); close(); }}>Checklist</Item>
            <Item icon={Minus} onClick={() => { c().setHorizontalRule().run(); close(); }}>Divider</Item>
            <Item icon={Code2} onClick={() => { c().toggleCodeBlock().run(); close(); }}>Code block</Item>
            <Item icon={Wand2} onClick={() => { onInsert("ai-write"); close(); }}>Write with AI</Item>
          </>
        )}
      </Dropdown>
      <Dropdown label="More" width={220} trigger={<MoreHorizontal size={18} />}>
        {(close) => (
          <>
            <Item icon={SupIcon} active={editor.isActive("superscript")} hint="Ctrl+." onClick={() => { c().toggleSuperscript().run(); close(); }}>Superscript</Item>
            <Item icon={SubIcon} active={editor.isActive("subscript")} hint="Ctrl+," onClick={() => { c().toggleSubscript().run(); close(); }}>Subscript</Item>
            <Item icon={Code} active={editor.isActive("code")} hint="Ctrl+E" onClick={() => { c().toggleCode().run(); close(); }}>Inline code</Item>
            <Item icon={Link2Off} onClick={() => { c().extendMarkRange("link").unsetLink().run(); close(); }}>Remove link</Item>
            <Item icon={RemoveFormatting} onClick={() => { c().unsetAllMarks().clearNodes().run(); close(); }}>Clear formatting</Item>
          </>
        )}
      </Dropdown>
      {editor.isActive("table") && <TableBar editor={editor} />}
    </div>
  );
}

/** Inserts a 3×3 table with a header row. */
export function insertTable(editor: Editor) {
  editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
}

/** Asks for a YouTube link and embeds it (privacy-friendly youtube-nocookie.com). */
export function insertVideo(editor: Editor) {
  const url = window.prompt("YouTube link (https://www.youtube.com/watch?v=… or https://youtu.be/…)");
  if (!url) return;
  if (!/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(url.trim())) { window.alert("That doesn't look like a YouTube link."); return; }
  editor.chain().focus().setYoutubeVideo({ src: url.trim() }).run();
}

/** Row / column / header / merge controls, shown while the cursor is inside a table. */
function TableBar({ editor }: { editor: Editor }) {
  const c = () => editor.chain().focus();
  const b = "flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] text-ink hover:bg-black/[0.05] disabled:opacity-30";
  return (
    <div className="mt-1.5 flex w-full flex-wrap items-center gap-0.5 border-t border-black/[0.06] pt-1.5" role="group" aria-label="Table">
      <span className="mr-1 flex items-center gap-1.5 px-1 text-[12px] uppercase tracking-[0.14em] text-ink-soft"><Table2 size={14} /> Table</span>
      <button type="button" onMouseDown={(e) => e.preventDefault()} className={b} onClick={() => c().addRowBefore().run()}><Rows3 size={15} /> Row above</button>
      <button type="button" onMouseDown={(e) => e.preventDefault()} className={b} onClick={() => c().addRowAfter().run()}><Rows3 size={15} /> Row below</button>
      <button type="button" onMouseDown={(e) => e.preventDefault()} className={b} onClick={() => c().addColumnBefore().run()}><Columns3 size={15} /> Col left</button>
      <button type="button" onMouseDown={(e) => e.preventDefault()} className={b} onClick={() => c().addColumnAfter().run()}><Columns3 size={15} /> Col right</button>
      <Sep />
      <button type="button" onMouseDown={(e) => e.preventDefault()} className={b} onClick={() => c().toggleHeaderRow().run()}>Header row</button>
      <button type="button" onMouseDown={(e) => e.preventDefault()} className={b} disabled={!editor.can().mergeOrSplit()} onClick={() => c().mergeOrSplit().run()}><TableCellsMerge size={15} /> Merge / split</button>
      <Sep />
      <button type="button" onMouseDown={(e) => e.preventDefault()} className={b} onClick={() => c().deleteRow().run()}>Delete row</button>
      <button type="button" onMouseDown={(e) => e.preventDefault()} className={b} onClick={() => c().deleteColumn().run()}>Delete column</button>
      <button type="button" onMouseDown={(e) => e.preventDefault()} className={cn(b, "text-[#B42318] hover:bg-[#FDECEC]")} onClick={() => c().deleteTable().run()}><Trash2 size={15} /> Delete table</button>
    </div>
  );
}

/* ---------------- Slash menu ("type / for blocks") ---------------- */

type SlashItem = { id: string; label: string; hint: string; icon: typeof Bold; run: (e: Editor) => void };

export const SLASH_ITEMS = (onInsert: (a: InsertAction) => void): SlashItem[] => [
  { id: "p", label: "Text", hint: "Plain paragraph", icon: Pilcrow, run: (e) => e.chain().focus().setParagraph().run() },
  { id: "h2", label: "Heading 2", hint: "Section title", icon: Heading2, run: (e) => e.chain().focus().setHeading({ level: 2 }).run() },
  { id: "h3", label: "Heading 3", hint: "Sub-section", icon: Heading3, run: (e) => e.chain().focus().setHeading({ level: 3 }).run() },
  { id: "h4", label: "Heading 4", hint: "Small heading", icon: Heading4, run: (e) => e.chain().focus().setHeading({ level: 4 }).run() },
  { id: "ul", label: "Bullet list", hint: "Simple list", icon: List, run: (e) => e.chain().focus().toggleBulletList().run() },
  { id: "ol", label: "Numbered list", hint: "Ordered list", icon: ListOrdered, run: (e) => e.chain().focus().toggleOrderedList().run() },
  { id: "quote", label: "Quote", hint: "Pull quote", icon: Quote, run: (e) => e.chain().focus().setBlockquote().run() },
  { id: "code", label: "Code block", hint: "Monospace", icon: Code2, run: (e) => e.chain().focus().setCodeBlock().run() },
  { id: "todo", label: "Checklist", hint: "To-do items", icon: ListChecks, run: (e) => e.chain().focus().toggleTaskList().run() },
  { id: "table", label: "Table", hint: "3 × 3 with header", icon: Table2, run: (e) => insertTable(e) },
  { id: "video", label: "YouTube video", hint: "Embed a video", icon: YoutubeIcon, run: (e) => insertVideo(e) },
  { id: "hr", label: "Divider", hint: "Thin line", icon: Minus, run: (e) => e.chain().focus().setHorizontalRule().run() },
  { id: "img", label: "Image", hint: "Stock or upload", icon: ImageIcon, run: () => onInsert("image") },
  { id: "aiimg", label: "AI image", hint: "Generate", icon: Sparkles, run: () => onInsert("ai-image") },
  { id: "ai", label: "Write with AI", hint: "Open assistant", icon: Wand2, run: () => onInsert("ai-write") },
];

export function SlashMenu({ editor, onInsert }: { editor: Editor; onInsert: (a: InsertAction) => void }) {
  const [state, setState] = useState<{ query: string; from: number; x: number; y: number } | null>(null);
  const [index, setIndex] = useState(0);
  const items = SLASH_ITEMS(onInsert).filter((i) => !state || i.label.toLowerCase().includes(state.query.toLowerCase()));
  // latest values for the editor's keydown listener (registered once per editor)
  const stateRef = useRef(state);
  const itemsRef = useRef(items);
  const indexRef = useRef(index);
  useLayoutEffect(() => { stateRef.current = state; itemsRef.current = items; indexRef.current = index; });

  useEffect(() => {
    const check = () => {
      const { $from, empty } = editor.state.selection;
      const parent = $from.parent;
      if (!empty || parent.type.name !== "paragraph") return setState(null);
      const text = parent.textContent.slice(0, $from.parentOffset);
      const m = /^\/([\w ]{0,20})$/.exec(text);
      if (!m) return setState(null);
      const coords = editor.view.coordsAtPos($from.pos);
      setState((prev) => {
        if (!prev || prev.query !== m[1]) setIndex(0);
        return { query: m[1], from: $from.start(), x: coords.left, y: coords.bottom };
      });
    };
    editor.on("update", check); editor.on("selectionUpdate", check);
    return () => { editor.off("update", check); editor.off("selectionUpdate", check); };
  }, [editor]);

  const choose = (item: SlashItem) => {
    const s = stateRef.current;
    if (!s) return;
    editor.chain().focus().deleteRange({ from: s.from, to: editor.state.selection.from }).run();
    setState(null);
    item.run(editor);
  };

  useEffect(() => {
    const dom = editor.view.dom;
    const onKey = (e: KeyboardEvent) => {
      if (!stateRef.current || !itemsRef.current.length) return;
      if (e.key === "ArrowDown") { e.preventDefault(); setIndex((i) => (i + 1) % itemsRef.current.length); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setIndex((i) => (i - 1 + itemsRef.current.length) % itemsRef.current.length); }
      else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); choose(itemsRef.current[indexRef.current]); }
      else if (e.key === "Escape") setState(null);
    };
    dom.addEventListener("keydown", onKey, true);
    return () => dom.removeEventListener("keydown", onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  if (!state || !items.length) return null;
  return (
    <div className="fixed z-50 max-h-80 w-64 overflow-y-auto rounded-xl border border-black/[0.08] bg-white p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.14)]"
      style={{ left: state.x, top: state.y + 8 }} role="listbox" aria-label="Insert block">
      <p className="px-2.5 pb-1 pt-1.5 text-xs text-ink-soft">Blocks</p>
      {items.map((it, i) => (
        <button key={it.id} type="button" role="option" aria-selected={i === index} onMouseDown={(e) => { e.preventDefault(); choose(it); }} onMouseEnter={() => setIndex(i)}
          className={cn("flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left", i === index && "bg-black/[0.05]")}>
          <span className="flex h-8 w-8 items-center justify-center rounded-md border border-black/[0.08] bg-white"><it.icon size={16} /></span>
          <span><span className="block text-sm">{it.label}</span><span className="block text-xs text-ink-soft">{it.hint}</span></span>
        </button>
      ))}
    </div>
  );
}
