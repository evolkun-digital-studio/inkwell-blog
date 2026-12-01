"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, Flag, Loader2, MessageSquareReply, Trash2, Undo2 } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { findLink } from "@/lib/comments/noLinks";
import { Card } from "./shell";
import { LocalTime } from "./bits";

type Row = {
  id: string; parentId: string | null; name: string; avatar: string | null; text: string; status: string;
  createdAt: string; postTitle: string; postUrl: string | null; reported: boolean;
};
type Status = "all" | "pending" | "visible" | "hidden";
type Action = "approve" | "hide" | "delete";

export function CommentsTable({ rows, status, selectedPost }: {
  rows: Row[]; status: Status; selectedPost: { id: string; title: string; commentsEnabled: boolean } | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [error, setError] = useState("");
  const [enabled, setEnabled] = useState(selectedPost?.commentsEnabled ?? true);
  const [, start] = useTransition();

  const act = async (ids: string[], action: Action) => {
    if (action === "delete" && !confirm(ids.length > 1 ? `Delete ${ids.length} comments?` : "Delete this comment?")) return;
    setBusy(ids.length > 1 ? "all" : ids[0]);
    const response = await fetch("/api/admin/comments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, action }) });
    setBusy(null);
    if (!response.ok) { setError("Could not update comments."); return; }
    setGone((current) => new Set([...current, ...ids]));
    setSelected(new Set());
    start(() => router.refresh());
  };

  const sendReply = async (commentId: string) => {
    if (!replyText.trim() || findLink(replyText)) return;
    setBusy(commentId);
    setError("");
    const response = await fetch("/api/admin/comments/reply", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commentId, text: replyText, language: "en" }),
    });
    const data = await response.json() as { error?: string };
    setBusy(null);
    if (!response.ok) {
      setError(data.error === "noLinks" ? "Links aren't allowed in comments." : "Could not post reply.");
      return;
    }
    setReplyText("");
    setReplyingTo(null);
    start(() => router.refresh());
  };

  const togglePost = async () => {
    if (!selectedPost) return;
    const next = !enabled;
    setBusy("post");
    const response = await fetch("/api/admin/comments/settings", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId: selectedPost.id, enabled: next }),
    });
    setBusy(null);
    if (!response.ok) { setError("Could not update article comment settings."); return; }
    setEnabled(next);
    start(() => router.refresh());
  };

  const visible = rows.filter((row) => !gone.has(row.id));
  const btn = "inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm disabled:opacity-50";
  const check = (id: string, value: boolean) => setSelected((current) => {
    const next = new Set(current);
    if (value) next.add(id); else next.delete(id);
    return next;
  });
  const allSelected = visible.length > 0 && visible.every((row) => selected.has(row.id));
  return (
    <Card className="mt-6">
      {selectedPost && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] px-5 py-4 sm:px-6">
          <div><p className="text-sm [font-weight:500]">{selectedPost.title}</p><p className="text-xs text-ink-soft">Comments for this article</p></div>
          <button type="button" onClick={togglePost} disabled={busy === "post"} className={`${btn} ${enabled ? "bg-[#E8F5EC] text-[#167A3A]" : "bg-black/[0.05] text-ink-soft"}`}>
            {busy === "post" ? <Loader2 size={15} className="animate-spin" /> : null}Comments {enabled ? "on" : "off"}
          </button>
        </div>
      )}
      {visible.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] px-5 py-3 sm:px-6">
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" checked={allSelected} onChange={(event) => setSelected(event.target.checked ? new Set(visible.map((row) => row.id)) : new Set())} />
            Select all
          </label>
          {!!selected.size && <div className="flex flex-wrap gap-2">
            {status !== "visible" && <button type="button" onClick={() => act([...selected], "approve")} disabled={!!busy} className={`${btn} bg-[#E8F5EC] text-[#167A3A]`}><Check size={15} />Approve selected</button>}
            {status !== "hidden" && <button type="button" onClick={() => act([...selected], "hide")} disabled={!!busy} className={`${btn} bg-black/[0.05] text-ink-soft`}>Hide selected</button>}
            <button type="button" onClick={() => act([...selected], "delete")} disabled={!!busy} className={`${btn} text-[#C2272D]`}>Delete selected</button>
          </div>}
        </div>
      )}
      {error && <p className="px-6 pt-4 text-sm text-[#C2272D]" role="alert">{error}</p>}
      <ul className="divide-y divide-black/[0.06]">
        {visible.map((comment) => (
          <li key={comment.id} className="flex flex-col gap-3 px-5 py-5 sm:flex-row sm:items-start sm:px-6">
            <input type="checkbox" aria-label={`Select comment by ${comment.name}`} checked={selected.has(comment.id)} onChange={(event) => check(comment.id, event.target.checked)} className="mt-2" />
            <Avatar name={comment.name} src={comment.avatar} size={36} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 text-[15px]"><span>{comment.name}</span> <span className="text-sm text-ink-soft">· <LocalTime date={comment.createdAt} withTime /></span>
                {comment.parentId && <span className="rounded-full bg-black/[0.05] px-2 py-0.5 text-xs text-ink-soft">Reply</span>}
                {comment.reported && <span className="inline-flex items-center gap-1 rounded-full bg-[#FDECEC] px-2 py-0.5 text-xs text-[#C2272D]"><Flag size={12} />Reported</span>}
              </p>
              <p className="mt-1 whitespace-pre-line text-[15px] leading-6 [overflow-wrap:anywhere]">{comment.text}</p>
              <p className="mt-2 text-sm text-ink-soft">On {comment.postUrl
                ? <a href={comment.postUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#4E6B44] hover:underline">“{comment.postTitle}” <ExternalLink size={13} /></a>
                : <span>“{comment.postTitle}”</span>}</p>
              {replyingTo === comment.id && (
                <div className="mt-3 space-y-2">
                  <textarea value={replyText} onChange={(event) => setReplyText(event.target.value)} maxLength={1000} rows={3} className="admin-field w-full resize-y" placeholder="Write an author reply" />
                  {findLink(replyText) && <p className="text-sm text-[#C2272D]">Links aren&apos;t allowed in comments.</p>}
                  <div className="flex gap-2"><button type="button" onClick={() => sendReply(comment.id)} disabled={!!busy || !replyText.trim() || !!findLink(replyText)} className={`${btn} bg-green text-white`}>{busy === comment.id ? <Loader2 size={15} className="animate-spin" /> : <MessageSquareReply size={15} />}Reply as author</button>
                    <button type="button" onClick={() => setReplyingTo(null)} className={`${btn} bg-black/[0.05] text-ink-soft`}>Cancel</button></div>
                </div>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {comment.status === "visible"
                ? <button type="button" onClick={() => act([comment.id], "hide")} disabled={!!busy} className={`${btn} bg-black/[0.05] text-ink-soft hover:text-ink`}>Hide</button>
                : <button type="button" onClick={() => act([comment.id], "approve")} disabled={!!busy} className={`${btn} bg-[#E8F5EC] text-[#167A3A] hover:bg-[#D9EFE0]`}>
                  {busy === comment.id ? <Loader2 size={15} className="animate-spin" /> : comment.status === "hidden" ? <Undo2 size={15} /> : <Check size={15} />}
                  {comment.status === "hidden" ? "Restore" : "Approve"}
                </button>}
              {comment.status === "visible" && <button type="button" onClick={() => { setReplyingTo(replyingTo === comment.id ? null : comment.id); setReplyText(""); }} className={`${btn} bg-black/[0.05] text-ink-soft`}><MessageSquareReply size={15} />Reply</button>}
              <button type="button" onClick={() => act([comment.id], "delete")} disabled={!!busy} className={`${btn} text-[#C2272D] hover:bg-[#FDECEC]`} aria-label={`Delete comment by ${comment.name}`}>
                {busy === comment.id ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} Delete
              </button>
            </div>
          </li>
        ))}
        {visible.length === 0 && (
          <li className="px-6 py-16 text-center text-ink-soft">No comments match these filters.</li>
        )}
      </ul>
    </Card>
  );
}
