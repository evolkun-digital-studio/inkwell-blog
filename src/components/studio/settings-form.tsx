"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Card } from "./shell";

type S = { plagiarismMin: number; siteTagline: string; homepageShowcase: { postIds: string[]; autoplay: boolean; interval: number }; topBlogs: { postIds: string[]; enabled: boolean; heading: string }; moreStories: { postIds: string[]; enabled: boolean; heading: string; initialVisible: number; showSearch: boolean; showSort: boolean; showDueToday: boolean; dueDates: Record<string, string>; descriptions: Record<string, string> }; comments: { guestsAllowed: boolean; approveNewGuests: boolean } };
type ShowcasePost = { id: string; title: string; locale: string; coverImage: string | null };

function Row({ label, hint, children }: { label: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-3 border-b border-black/[0.06] px-6 py-5 last:border-0 sm:grid-cols-[1fr_280px] sm:items-center">
      <div><p className="">{label}</p><p className="text-sm text-ink-soft">{hint}</p></div>{children}
    </div>
  );
}

export function SettingsForm({ initial, integrations, showcasePosts }: { initial: S; integrations: { label: string; ok: boolean; hint: string }[]; showcasePosts: ShowcasePost[] }) {
  const [s, setS] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [topQuery, setTopQuery] = useState("");
  const [topPreview, setTopPreview] = useState(false);
  const save = async () => {
    setBusy(true);
    const r = await fetch("/api/admin/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s) });
    setBusy(false);
    if (r.ok) { setSaved(true); setTimeout(() => setSaved(false), 1800); } else alert("Could not save settings");
  };
  const input = "h-11 w-full rounded-xl border border-black/[0.08] px-3 text-[15px] outline-none focus:border-[#4E6B44]";
  const move = (id: string, direction: -1 | 1) => setS((value) => { const ids = [...value.homepageShowcase.postIds]; const i = ids.indexOf(id); const next = i + direction; if (i < 0 || next < 0 || next >= ids.length) return value; [ids[i], ids[next]] = [ids[next], ids[i]]; return { ...value, homepageShowcase: { ...value.homepageShowcase, postIds: ids } }; });
  const drop = (targetId: string) => setS((value) => { if (!dragId || dragId === targetId) return value; const ids = [...value.homepageShowcase.postIds]; const from = ids.indexOf(dragId); const to = ids.indexOf(targetId); if (from < 0 || to < 0) return value; ids.splice(from, 1); ids.splice(to, 0, dragId); return { ...value, homepageShowcase: { ...value.homepageShowcase, postIds: ids } }; });
  const topMove = (id: string, direction: -1 | 1) => setS((value) => { const ids = [...value.topBlogs.postIds]; const i = ids.indexOf(id); const next = i + direction; if (i < 0 || next < 0 || next >= ids.length) return value; [ids[i], ids[next]] = [ids[next], ids[i]]; return { ...value, topBlogs: { ...value.topBlogs, postIds: ids } }; });
  const topDrop = (targetId: string) => setS((value) => { if (!dragId || dragId === targetId) return value; const ids = [...value.topBlogs.postIds]; const from = ids.indexOf(dragId); const to = ids.indexOf(targetId); if (from < 0 || to < 0) return value; ids.splice(from, 1); ids.splice(to, 0, dragId); return { ...value, topBlogs: { ...value.topBlogs, postIds: ids } }; });
  const moreMove = (id: string, direction: -1 | 1) => setS((value) => { const ids = [...value.moreStories.postIds]; const i = ids.indexOf(id); const next = i + direction; if (i < 0 || next < 0 || next >= ids.length) return value; [ids[i], ids[next]] = [ids[next], ids[i]]; return { ...value, moreStories: { ...value.moreStories, postIds: ids } }; });
  return (
    <div className="mt-8 space-y-6">
      <Card>
        <h3 className="px-6 pt-6 text-[17px]">Content quality</h3>
        <Row label="Minimum originality to publish" hint="Articles below this plagiarism-check score can't be published (admins can override).">
          <div className="flex items-center gap-3"><input type="range" min={0} max={100} value={s.plagiarismMin} onChange={(e) => setS({ ...s, plagiarismMin: Number(e.target.value) })} className="flex-1 accent-[#4E6B44]" /><span className="w-12 text-right">{s.plagiarismMin}%</span></div>
        </Row>
        <Row label="Site tagline" hint="Used in the browser title of the home page."><input className={input} value={s.siteTagline} onChange={(e) => setS({ ...s, siteTagline: e.target.value })} /></Row>
      </Card>
      <Card>
        <h3 className="px-6 pt-6 text-[17px]">Comments</h3>
        <Row label="Allow guest comments" hint="Visitors can comment without signing in.">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.comments.guestsAllowed} onChange={(e) => setS({ ...s, comments: { ...s.comments, guestsAllowed: e.target.checked } })} /> Enabled</label>
        </Row>
        <Row label="Review first guest comments" hint="Hold each guest's first comment until a moderator approves it.">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.comments.approveNewGuests} onChange={(e) => setS({ ...s, comments: { ...s.comments, approveNewGuests: e.target.checked } })} /> Enabled</label>
        </Row>
      </Card>
      <Card>
        <div className="px-6 pt-6"><h3 className="text-[17px]">More Stories</h3><p className="mt-1 text-sm text-ink-soft">Manage the compact article list below the homepage hero.</p></div>
        <Row label="Section" hint="Heading, visibility and the initial number of stories."><div className="grid gap-2 sm:grid-cols-[1fr_130px_70px]"><input className={input} value={s.moreStories.heading} onChange={(e) => setS({ ...s, moreStories: { ...s.moreStories, heading: e.target.value } })} /><select className={input} value={s.moreStories.initialVisible} onChange={(e) => setS({ ...s, moreStories: { ...s.moreStories, initialVisible: Number(e.target.value) } })}><option value={5}>5 stories</option><option value={8}>8 stories</option><option value={10}>10 stories</option></select><button type="button" onClick={() => setS({ ...s, moreStories: { ...s.moreStories, enabled: !s.moreStories.enabled } })} className={`rounded-full px-3 text-sm ${s.moreStories.enabled ? "bg-green text-white" : "bg-black/[0.06] text-ink-soft"}`}>{s.moreStories.enabled ? "On" : "Off"}</button></div></Row>
        <Row label="Controls" hint="Choose which public filters visitors can use."><div className="flex flex-wrap gap-3 text-sm"><label><input type="checkbox" checked={s.moreStories.showSearch} onChange={(e) => setS({ ...s, moreStories: { ...s.moreStories, showSearch: e.target.checked } })} /> Search</label><label><input type="checkbox" checked={s.moreStories.showSort} onChange={(e) => setS({ ...s, moreStories: { ...s.moreStories, showSort: e.target.checked } })} /> Sort</label><label><input type="checkbox" checked={s.moreStories.showDueToday} onChange={(e) => setS({ ...s, moreStories: { ...s.moreStories, showDueToday: e.target.checked } })} /> Due today</label></div></Row>
        <div className="border-t border-black/[0.06] px-6 py-5"><p className="mb-3 text-sm text-ink-soft">Select and reorder published stories. Selected rows can be dragged.</p><div className="space-y-2">{showcasePosts.map((post) => { const selected = s.moreStories.postIds.includes(post.id); const position = s.moreStories.postIds.indexOf(post.id); return <div key={post.id} draggable={selected} onDragStart={() => setDragId(post.id)} onDragOver={(event) => event.preventDefault()} onDrop={() => { if (dragId && dragId !== post.id) { const ids = [...s.moreStories.postIds]; const from = ids.indexOf(dragId); const to = ids.indexOf(post.id); if (from >= 0 && to >= 0) { ids.splice(from, 1); ids.splice(to, 0, dragId); setS({ ...s, moreStories: { ...s.moreStories, postIds: ids } }); } } setDragId(null); }} className="flex items-center gap-3 rounded-xl border border-black/[0.07] p-2"><input type="checkbox" checked={selected} onChange={() => setS({ ...s, moreStories: { ...s.moreStories, postIds: selected ? s.moreStories.postIds.filter((id) => id !== post.id) : [...s.moreStories.postIds, post.id] } })} /><span className="min-w-0 flex-1 truncate text-sm">{post.title} <span className="text-ink-soft">({post.locale})</span></span>{selected && <><button type="button" aria-label="Move story up" disabled={position === 0} onClick={() => moreMove(post.id, -1)} className="px-2 text-ink-soft disabled:opacity-30">↑</button><button type="button" aria-label="Move story down" disabled={position === s.moreStories.postIds.length - 1} onClick={() => moreMove(post.id, 1)} className="px-2 text-ink-soft disabled:opacity-30">↓</button></>}</div>; })}</div></div>
      </Card>
      <Card>
        <div className="px-6 pt-6"><h3 className="text-[17px]">Top Blogs</h3><p className="mt-1 text-sm text-ink-soft">Choose up to three published blog cards for the homepage.</p></div>
        <Row label="Section" hint="Edit the heading or disable the section entirely."><div className="flex gap-2"><input className={input} value={s.topBlogs.heading} onChange={(e) => setS({ ...s, topBlogs: { ...s.topBlogs, heading: e.target.value } })} /><button type="button" onClick={() => setTopPreview((value) => !value)} className="shrink-0 rounded-full border border-black/[0.1] px-3 text-sm">{topPreview ? "Hide preview" : "Preview"}</button><button type="button" onClick={() => setS({ ...s, topBlogs: { ...s.topBlogs, enabled: !s.topBlogs.enabled } })} className={`shrink-0 rounded-full px-3 text-sm ${s.topBlogs.enabled ? "bg-green text-white" : "bg-black/[0.06] text-ink-soft"}`}>{s.topBlogs.enabled ? "On" : "Off"}</button></div></Row>
        {topPreview && <div className="mx-6 mt-4 grid gap-3 sm:grid-cols-3">{s.topBlogs.postIds.map((id) => <div key={id} className="rounded-xl bg-[#fbfaf7] p-3 text-sm">{showcasePosts.find((post) => post.id === id)?.title ?? "Selected blog"}</div>)}</div>}
        <div className="border-t border-black/[0.06] px-6 py-5"><input className={input} placeholder="Search published blogs" value={topQuery} onChange={(e) => setTopQuery(e.target.value)} /><div className="mt-3 space-y-2">{showcasePosts.filter((post) => post.title.toLowerCase().includes(topQuery.toLowerCase())).map((post) => { const selected = s.topBlogs.postIds.includes(post.id); const position = s.topBlogs.postIds.indexOf(post.id); return <div key={post.id} draggable={selected} onDragStart={() => setDragId(post.id)} onDragOver={(event) => event.preventDefault()} onDrop={() => { topDrop(post.id); setDragId(null); }} className="flex items-center gap-3 rounded-xl border border-black/[0.07] p-2"><input type="checkbox" checked={selected} disabled={!selected && s.topBlogs.postIds.length >= 3} onChange={() => setS({ ...s, topBlogs: { ...s.topBlogs, postIds: selected ? s.topBlogs.postIds.filter((id) => id !== post.id) : [...s.topBlogs.postIds, post.id] } })} /><span className="min-w-0 flex-1 truncate text-sm">{post.title} <span className="text-ink-soft">({post.locale})</span></span>{selected && <><button type="button" aria-label="Move top blog up" disabled={position === 0} onClick={() => topMove(post.id, -1)} className="px-2 text-ink-soft disabled:opacity-30">↑</button><button type="button" aria-label="Move top blog down" disabled={position === s.topBlogs.postIds.length - 1} onClick={() => topMove(post.id, 1)} className="px-2 text-ink-soft disabled:opacity-30">↓</button></>}</div>; })}</div></div>
      </Card>
      <button onClick={save} disabled={busy} className="flex items-center gap-2 rounded-full bg-[#4E6B44] px-6 py-2.5 text-[15px] text-white">
        {busy ? <Loader2 size={16} className="animate-spin" /> : saved ? <Check size={16} /> : null} {saved ? "Saved" : "Save settings"}
      </button>
      <Card>
        <div className="px-6 pt-6"><h3 className="text-[17px]">Homepage Showcase</h3><p className="mt-1 text-sm text-ink-soft">Choose up to five published blog articles for the rotating “Read the latest” feature.</p></div>
        <Row label="Autoplay" hint="Pause automatically when visitors hover or focus the feature."><button type="button" onClick={() => setS({ ...s, homepageShowcase: { ...s.homepageShowcase, autoplay: !s.homepageShowcase.autoplay } })} className={`rounded-full px-4 py-2 text-sm ${s.homepageShowcase.autoplay ? "bg-green text-white" : "bg-black/[0.06] text-ink-soft"}`}>{s.homepageShowcase.autoplay ? "Enabled" : "Disabled"}</button></Row>
        <Row label="Slide interval" hint="How long each article remains visible."><select className={input} value={s.homepageShowcase.interval} onChange={(e) => setS({ ...s, homepageShowcase: { ...s.homepageShowcase, interval: Number(e.target.value) } })}><option value={3000}>3 seconds</option><option value={5000}>5 seconds</option><option value={8000}>8 seconds</option><option value={10000}>10 seconds</option><option value={15000}>15 seconds</option></select></Row>
        <div className="border-t border-black/[0.06] px-6 py-5"><div className="mb-3 flex items-center justify-between gap-3"><p className="text-sm text-ink-soft">Select up to five articles. Drag selected rows to reorder them, or use the keyboard-friendly arrows.</p><button type="button" onClick={() => setPreview((value) => !value)} className="shrink-0 rounded-full border border-black/[0.1] px-3 py-1.5 text-sm">{preview ? "Hide preview" : "Preview"}</button></div>{preview && <div className="mb-4 overflow-hidden rounded-2xl bg-[#fbfaf7] p-4"><p className="text-xs uppercase tracking-[0.16em] text-ink-soft">Homepage Showcase preview</p><p className="mt-2 text-lg">{showcasePosts.find((post) => post.id === s.homepageShowcase.postIds[0])?.title ?? "Select an article to preview"}</p><p className="mt-1 text-sm text-ink-soft">{s.homepageShowcase.postIds.length} active slide{s.homepageShowcase.postIds.length === 1 ? "" : "s"} · {s.homepageShowcase.autoplay ? `${s.homepageShowcase.interval / 1000}s autoplay` : "autoplay off"}</p></div>}<div className="space-y-2">{showcasePosts.map((post) => { const selected = s.homepageShowcase.postIds.includes(post.id); const position = s.homepageShowcase.postIds.indexOf(post.id); return <div key={post.id} draggable={selected} onDragStart={() => setDragId(post.id)} onDragOver={(event) => event.preventDefault()} onDrop={() => { drop(post.id); setDragId(null); }} className="flex items-center gap-3 rounded-xl border border-black/[0.07] p-2"><input type="checkbox" checked={selected} disabled={!selected && s.homepageShowcase.postIds.length >= 5} onChange={() => setS({ ...s, homepageShowcase: { ...s.homepageShowcase, postIds: selected ? s.homepageShowcase.postIds.filter((id) => id !== post.id) : [...s.homepageShowcase.postIds, post.id] } })} /><span className="min-w-0 flex-1 truncate text-sm">{post.title} <span className="text-ink-soft">({post.locale})</span></span>{selected && <><button type="button" aria-label="Move article up" disabled={position === 0} onClick={() => move(post.id, -1)} className="px-2 text-ink-soft disabled:opacity-30">↑</button><button type="button" aria-label="Move article down" disabled={position === s.homepageShowcase.postIds.length - 1} onClick={() => move(post.id, 1)} className="px-2 text-ink-soft disabled:opacity-30">↓</button></>}</div>; })}</div></div>
      </Card>
      <Card>
        <h3 className="px-6 pt-6 text-[17px]">Integrations</h3>
        <p className="px-6 text-sm text-ink-soft">Set these in your .env file (or your hosting provider&apos;s environment variables).</p>
        <ul className="mt-3 divide-y divide-black/[0.06]">
          {integrations.map((i) => (
            <li key={i.label} className="flex items-center justify-between gap-4 px-6 py-4">
              <div><p className="">{i.label}</p><p className="text-sm text-ink-soft">{i.hint}</p></div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-[13px] ${i.ok ? "bg-[#E8F5EC] text-[#167A3A]" : "bg-[#FFF4E5] text-[#B45309]"}`}>{i.ok ? "Connected" : "Demo mode"}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
