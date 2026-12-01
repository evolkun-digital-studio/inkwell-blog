"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArchiveRestore, Copy, ExternalLink, EyeOff, Loader2, Rocket, Search, Star, Trash2, X } from "lucide-react";
import { Card, StatusPill } from "./shell";
import { LocalTime } from "./bits";
import { Thumb } from "./thumb";
import { cn } from "@/lib/utils";
import { CONTENT_TYPES } from "@/lib/content-types";

type Row = {
  id: string; title: string; slug: string; coverImage: string | null; status: string; locale: string; contentType: string;
  publishedAt: string | null; scheduledAt: string | null; updatedAt: string; deletedAt: string | null; likes: number;
  authorName: string; authorUsername: string; isFeatured: boolean;
};

const TABS = [["all", "All"], ["draft", "Draft"], ["published", "Published"], ["unpublished", "Unpublished"], ["scheduled", "Scheduled"], ["deleted", "Deleted"]] as const;
const typeLabel = (t: string) => CONTENT_TYPES.find(([k]) => k === t)?.[1] ?? t;

export function ArticlesTable({ rows, counts, tab, q, type, sort, admin }: {
  rows: Row[]; counts: Record<string, number>; tab: string; q: string; type: string; sort: string; admin: boolean;
}) {
  const router = useRouter();
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState(q);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState("");

  const nav = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ tab, q: query, type, sort, ...patch });
    for (const [k, v] of [...p.entries()]) if (!v || v === "all" || (k === "sort" && v === "updated")) p.delete(k);
    setSel(new Set());
    start(() => router.push(`/admin/articles${p.size ? `?${p}` : ""}`));
  };

  const bulk = async (action: string) => {
    if (action === "delete" && !window.confirm(`Delete ${sel.size} article(s) forever? This can't be undone.`)) return;
    setBusy(action);
    const r = await fetch("/api/admin/posts/bulk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: [...sel], action }) });
    setBusy("");
    if (!r.ok) { alert((await r.json()).error ?? "Something went wrong"); return; }
    setSel(new Set());
    router.refresh();
  };

  const allChecked = rows.length > 0 && sel.size === rows.length;
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const date = (r: Row) => {
    if (r.deletedAt) return { label: "Deleted", d: r.deletedAt };
    if (r.status === "scheduled") return { label: "Scheduled", d: r.scheduledAt };
    if (r.status === "published") return { label: "Published", d: r.publishedAt };
    return { label: "Last edited", d: r.updatedAt };
  };

  const select = "h-12 rounded-xl border border-black/[0.08] bg-[#ffffff] px-4 text-[15px] outline-none";
  return (
    <div className="mt-8">
      <div className="inline-flex flex-wrap rounded-xl bg-[#ffffff] p-1 text-[15px]">
        {TABS.map(([k, label]) => (
          <button key={k} onClick={() => nav({ tab: k })} className={cn("rounded-lg px-4 py-1.5", tab === k ? "bg-[#ffffff] shadow-sm" : "text-ink-soft hover:text-ink")}>
            {label} {counts[k] ? <span className="ml-0.5 text-xs text-ink-faint">{counts[k]}</span> : null}
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        <form onSubmit={(e) => { e.preventDefault(); nav({ q: query }); }} className="flex h-12 w-full max-w-[330px] items-center gap-2 rounded-xl border border-black/[0.08] bg-[#ffffff] px-4">
          <Search size={17} className="text-ink-soft" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search articles" className="admin-field-unstyled w-full bg-transparent text-[15px] outline-none" />
          {query && <button type="button" onClick={() => { setQuery(""); nav({ q: "" }); }} aria-label="Clear"><X size={15} className="text-ink-soft" /></button>}
        </form>
        <select value={type} onChange={(e) => nav({ type: e.target.value })} className={select} aria-label="Content type">
          <option value="all">All content types</option>
          {CONTENT_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <select value={sort} onChange={(e) => nav({ sort: e.target.value })} className={select} aria-label="Sort">
          <option value="updated">Recently updated</option><option value="published">Recently published</option>
          <option value="title">Title A–Z</option><option value="likes">Most liked</option>
        </select>
        {pending && <Loader2 size={18} className="mt-3.5 animate-spin text-ink-soft" />}
      </div>

      <Card className="mt-5 overflow-hidden bg-[#ffffff]">
        <div className="flex h-[58px] items-center gap-4 border-b border-black/[0.06] px-6">
          <input type="checkbox" checked={allChecked} onChange={() => setSel(allChecked ? new Set() : new Set(rows.map((r) => r.id)))} className="h-5 w-5 accent-[#4E6B44]" aria-label="Select all" />
          {sel.size === 0 ? (
            <span className="text-[15px] text-ink-soft">{rows.length} article{rows.length === 1 ? "" : "s"}</span>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="mr-2">{sel.size} selected</span>
              {tab === "deleted" ? (
                <>
                  <BulkBtn onClick={() => bulk("restore")} busy={busy === "restore"} icon={ArchiveRestore}>Restore</BulkBtn>
                  {admin && <BulkBtn onClick={() => bulk("delete")} busy={busy === "delete"} icon={Trash2} danger>Delete forever</BulkBtn>}
                </>
              ) : (
                <>
                  <BulkBtn onClick={() => bulk("publish")} busy={busy === "publish"} icon={Rocket}>Publish</BulkBtn>
                  <BulkBtn onClick={() => bulk("unpublish")} busy={busy === "unpublish"} icon={EyeOff}>Unpublish</BulkBtn>
                  <BulkBtn onClick={() => bulk("feature")} busy={busy === "feature"} icon={Star}>Feature</BulkBtn>
                  <BulkBtn onClick={() => bulk("duplicate")} busy={busy === "duplicate"} icon={Copy}>Duplicate</BulkBtn>
                  <BulkBtn onClick={() => bulk("trash")} busy={busy === "trash"} icon={Trash2} danger>Move to trash</BulkBtn>
                </>
              )}
            </div>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead className="text-[15px] text-ink-soft">
              <tr className="border-b border-black/[0.06]">
                <th className="w-14" /><th className="py-3">Title</th><th className="py-3">Author</th>
                <th className="py-3">Status</th><th className="py-3 pr-6">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {rows.map((r) => {
                const d = date(r);
                return (
                  <tr key={r.id} className={cn("group hover:bg-black/[0.015]", sel.has(r.id) && "bg-[#F0F6FF]")}>
                    <td className="pl-6"><input type="checkbox" checked={sel.has(r.id)} onChange={() => toggle(r.id)} className="h-5 w-5 accent-[#4E6B44]" aria-label={`Select ${r.title}`} /></td>
                    <td className="py-4 pr-6">
                      <Link href={`/admin/articles/${r.id}`} className="flex items-center gap-4">
                        <Thumb src={r.coverImage} size={60} />
                        <span className="min-w-0">
                          <span className="line-clamp-2 text-[16px] leading-snug group-hover:underline">{r.title}{r.isFeatured && <Star size={13} className="ml-1.5 inline fill-brand-gold text-brand-gold" />}</span>
                          <span className="block truncate text-sm text-ink-soft">/{r.locale}/{r.slug}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="py-4 pr-6 text-[15px]">{r.authorName}</td>
                    <td className="py-4 pr-6"><span className="flex items-center gap-2 text-[14px] text-ink-soft">{typeLabel(r.contentType)} <StatusPill status={r.status} deleted={!!r.deletedAt} /></span></td>
                    <td className="py-4 pr-6 text-[15px]">
                      <span className="block text-sm text-ink-soft">{d.label}</span><LocalTime date={d.d} />
                      {r.status === "published" && !r.deletedAt && (
                        <a href={`/${r.locale}/@${r.authorUsername}/${r.slug}`} target="_blank" className="ml-2 inline-flex text-ink-faint hover:text-ink" aria-label="View live"><ExternalLink size={14} /></a>
                      )}
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && <tr><td colSpan={5} className="py-16 text-center text-ink-soft">No articles here yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function BulkBtn({ children, onClick, busy, icon: Icon, danger }: { children: React.ReactNode; onClick: () => void; busy?: boolean; icon: typeof Trash2; danger?: boolean }) {
  return (
    <button onClick={onClick} disabled={busy} className={cn("flex items-center gap-1.5 rounded-lg border px-3 py-1.5", danger ? "border-red-200 text-red-600 hover:bg-red-50" : "border-black/[0.08] hover:bg-black/[0.03]")}>
      {busy ? <Loader2 size={14} className="animate-spin" /> : <Icon size={14} />} {children}
    </button>
  );
}
