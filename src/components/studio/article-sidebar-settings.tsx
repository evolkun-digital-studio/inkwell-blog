"use client";

import { useState } from "react";
import { Card } from "./shell";

export type SidebarSection = { enabled: boolean; heading: string; postIds: string[]; autoFill: boolean };
export type SidebarSettings = { enabled: boolean; perList: number; hot: SidebarSection; recent: SidebarSection; viewed: SidebarSection };
export type SidebarPickerPost = { id: string; title: string; type: string };

type Key = "hot" | "recent" | "viewed";
const SECTIONS: { key: Key; name: string; auto: string }[] = [
  { key: "hot", name: "Hot Posts", auto: "featured stories first, then most liked and most viewed" },
  { key: "recent", name: "Recently Added", auto: "newest published stories" },
  { key: "viewed", name: "Most Viewed", auto: "highest real view counts" },
];
const MAX_PINS = 6;
const input = "h-11 w-full rounded-xl border border-black/[0.08] px-3 text-[15px] outline-none focus:border-[#4E6B44]";
const pill = (on: boolean) => `shrink-0 rounded-full px-3 py-2 text-sm ${on ? "bg-green text-white" : "bg-black/[0.06] text-ink-soft"}`;

function SectionEditor({ meta, value, onChange, posts, perList }: {
  meta: (typeof SECTIONS)[number]; value: SidebarSection; onChange: (v: SidebarSection) => void; posts: SidebarPickerPost[]; perList: number;
}) {
  const [query, setQuery] = useState("");
  const title = new Map(posts.map((p) => [p.id, p.title]));
  const set = (patch: Partial<SidebarSection>) => onChange({ ...value, ...patch });
  const move = (i: number, d: -1 | 1) => { const ids = [...value.postIds]; const j = i + d; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; set({ postIds: ids }); };
  const q = query.trim().toLowerCase();
  const matches = q ? posts.filter((p) => !value.postIds.includes(p.id) && p.title.toLowerCase().includes(q)).slice(0, 8) : [];

  return (
    <div className="border-t border-black/[0.06] px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p>{meta.name}</p><p className="text-sm text-ink-soft">Automatic: {meta.auto}.</p></div>
        <button type="button" onClick={() => set({ enabled: !value.enabled })} className={pill(value.enabled)}>{value.enabled ? "Shown" : "Hidden"}</button>
      </div>
      {value.enabled && (
        <div className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
            <input className={input} value={value.heading} maxLength={60} placeholder={`Heading (default: ${meta.name}, translated per language)`} onChange={(e) => set({ heading: e.target.value })} />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={value.autoFill} onChange={(e) => set({ autoFill: e.target.checked })} /> Fill remaining slots automatically</label>
          </div>
          <div>
            <p className="mb-2 text-sm text-ink-soft">Pinned stories ({value.postIds.length}/{MAX_PINS}) appear first, in this order. {perList} stories are shown per section.</p>
            {value.postIds.length > 0 && (
              <ol className="space-y-2">
                {value.postIds.map((id, i) => (
                  <li key={id} className="flex items-center gap-2 rounded-xl border border-black/[0.07] p-2 text-sm">
                    <span className="w-5 text-center text-ink-soft">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate">{title.get(id) ?? "Unavailable story (unpublished or deleted)"}</span>
                    <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="px-2 text-ink-soft disabled:opacity-30">↑</button>
                    <button type="button" aria-label="Move down" disabled={i === value.postIds.length - 1} onClick={() => move(i, 1)} className="px-2 text-ink-soft disabled:opacity-30">↓</button>
                    <button type="button" onClick={() => set({ postIds: value.postIds.filter((x) => x !== id) })} className="px-2 text-ink-soft hover:text-[#BE123C]">Remove</button>
                  </li>
                ))}
              </ol>
            )}
            {value.postIds.length < MAX_PINS && (
              <div className="mt-2">
                <input className={input} placeholder="Search published stories to pin…" value={query} onChange={(e) => setQuery(e.target.value)} />
                {matches.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {matches.map((p) => (
                      <li key={p.id}>
                        <button type="button" onClick={() => { set({ postIds: [...value.postIds, p.id] }); setQuery(""); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-black/[0.04]">
                          <span className="min-w-0 flex-1 truncate">{p.title}</span><span className="text-ink-soft">{p.type}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {!value.autoFill && value.postIds.length === 0 && <p className="mt-2 text-sm text-[#B45309]">Auto-fill is off and nothing is pinned, so this section will not appear.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

/** Stand-alone page body: the card plus its own save button (saves only the sidebar settings). */
export function ArticleSidebarForm({ initial, posts }: { initial: SidebarSettings; posts: SidebarPickerPost[] }) {
  const [value, setValue] = useState(initial);
  const [state, setState] = useState<"idle" | "busy" | "saved" | "error">("idle");
  const save = async () => {
    setState("busy");
    const r = await fetch("/api/admin/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ articleSidebar: value }) });
    setState(r.ok ? "saved" : "error");
    if (r.ok) setTimeout(() => setState("idle"), 1800);
  };
  return (
    <div className="mt-8 space-y-6">
      <ArticleSidebarCard value={value} onChange={setValue} posts={posts} />
      <div className="flex items-center gap-3">
        <button type="button" onClick={save} disabled={state === "busy"} className="rounded-full bg-[#4E6B44] px-6 py-2.5 text-[15px] text-white disabled:opacity-60">
          {state === "busy" ? "Saving…" : state === "saved" ? "Saved ✓" : "Save sidebar"}
        </button>
        {state === "error" && <p className="text-sm text-[#BE123C]">Could not save. Please try again.</p>}
      </div>
    </div>
  );
}

/** Admin card for the right-hand sidebar on article pages (Hot Posts, Recently Added, Most Viewed). */
export function ArticleSidebarCard({ value, onChange, posts }: { value: SidebarSettings; onChange: (v: SidebarSettings) => void; posts: SidebarPickerPost[] }) {
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3 px-6 pt-6 pb-5">
        <div><h3 className="text-[17px]">Article Sidebar</h3><p className="mt-1 text-sm text-ink-soft">The recommendation sections on the right of every article page. Pin stories or let them fill automatically.</p></div>
        <div className="flex items-center gap-2">
          <select className={`${input} w-auto`} value={value.perList} onChange={(e) => onChange({ ...value, perList: Number(e.target.value) })} aria-label="Stories per section">
            {[3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} per section</option>)}
          </select>
          <button type="button" onClick={() => onChange({ ...value, enabled: !value.enabled })} className={pill(value.enabled)}>{value.enabled ? "On" : "Off"}</button>
        </div>
      </div>
      {value.enabled && SECTIONS.map((meta) => (
        <SectionEditor key={meta.key} meta={meta} value={value[meta.key]} perList={value.perList} posts={posts} onChange={(v) => onChange({ ...value, [meta.key]: v })} />
      ))}
    </Card>
  );
}
