"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, Loader2, Trash2, Undo2 } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "./shell";
import { LocalTime } from "./bits";

type Row = { id: string; name: string; body: string; status: string; createdAt: string; postTitle: string; postUrl: string | null };
type Action = "approve" | "unapprove" | "delete";

export function CommentsTable({ rows, status }: { rows: Row[]; status: "pending" | "approved" }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [, start] = useTransition();

  const act = async (ids: string[], action: Action) => {
    if (action === "delete" && !confirm(ids.length > 1 ? `Delete ${ids.length} comments?` : "Delete this comment?")) return;
    setBusy(ids.length > 1 ? "all" : ids[0]);
    const r = await fetch("/api/admin/comments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, action }) });
    setBusy(null);
    if (!r.ok) { alert("Could not update comments."); return; }
    setGone((g) => new Set([...g, ...ids]));
    start(() => router.refresh());
  };

  const visible = rows.filter((r) => !gone.has(r.id));
  const btn = "inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm disabled:opacity-50";

  return (
    <Card className="mt-6">
      {status === "pending" && visible.length > 1 && (
        <div className="flex justify-end border-b border-black/[0.06] px-6 py-3">
          <button onClick={() => act(visible.map((r) => r.id), "approve")} disabled={!!busy} className={`${btn} bg-[#E8F5EC] text-[#167A3A]`}>
            {busy === "all" ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Approve all
          </button>
        </div>
      )}
      <ul className="divide-y divide-black/[0.06]">
        {visible.map((c) => (
          <li key={c.id} className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-start">
            <Avatar name={c.name} size={36} />
            <div className="min-w-0 flex-1">
              <p className="text-[15px]"><span className="">{c.name}</span> <span className="text-sm text-ink-soft">· <LocalTime date={c.createdAt} withTime /></span></p>
              <p className="mt-1 whitespace-pre-line text-[15px] leading-6 [overflow-wrap:anywhere]">{c.body}</p>
              <p className="mt-2 text-sm text-ink-soft">On {c.postUrl
                ? <a href={c.postUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#4E6B44] hover:underline">“{c.postTitle}” <ExternalLink size={13} /></a>
                : <span>“{c.postTitle}”</span>}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              {c.status === "pending" ? (
                <button onClick={() => act([c.id], "approve")} disabled={!!busy} className={`${btn} bg-[#E8F5EC] text-[#167A3A] hover:bg-[#D9EFE0]`}>
                  {busy === c.id ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Approve
                </button>
              ) : (
                <button onClick={() => act([c.id], "unapprove")} disabled={!!busy} className={`${btn} bg-black/[0.05] text-ink-soft hover:text-ink`}>
                  <Undo2 size={15} /> Unapprove
                </button>
              )}
              <button onClick={() => act([c.id], "delete")} disabled={!!busy} className={`${btn} text-[#C2272D] hover:bg-[#FDECEC]`} aria-label={`Delete comment by ${c.name}`}>
                <Trash2 size={15} /> Delete
              </button>
            </div>
          </li>
        ))}
        {visible.length === 0 && (
          <li className="px-6 py-16 text-center text-ink-soft">{status === "pending" ? "No comments waiting for approval." : "No approved comments yet."}</li>
        )}
      </ul>
    </Card>
  );
}
