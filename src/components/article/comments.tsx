"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, ChevronDown, Loader2, MessageCircle, Pencil, Send, ThumbsUp, Trash2, Flag } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { useArticle } from "./interactions";
import { findLink } from "@/lib/comments/noLinks";
import { renameLocalKey } from "@/lib/local-storage-rename";

type CommentRow = {
  id: string;
  author: { name: string; avatar: string | null; isGuest: boolean };
  text: string;
  createdAt: string;
  editedAt: string | null;
  likes: number;
  replyCount: number;
  liked: boolean;
  canEdit: boolean;
  isPostAuthor: boolean;
  replies?: CommentRow[];
};
type PageResponse = {
  comments: CommentRow[];
  nextCursor: string | null;
  count: number;
  commentsEnabled: boolean;
  guestsAllowed: boolean;
  authenticated: boolean;
  viewer: { name: string; avatar: string | null } | null;
  formToken: string;
};

function relativeTime(value: string, locale: string) {
  const seconds = Math.round((new Date(value).getTime() - Date.now()) / 1000);
  const abs = Math.abs(seconds);
  const [unit, divisor] = abs < 60 ? ["second", 1] : abs < 3600 ? ["minute", 60] : abs < 86400 ? ["hour", 3600] : ["day", 86400];
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(Math.round(seconds / divisor), unit as Intl.RelativeTimeFormatUnit);
}

export function Comments({ postId }: { postId: string }) {
  const t = useTranslations("article");
  const locale = useLocale();
  const { comments: count, setComments: setCount } = useArticle();
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [loadedKey, setLoadedKey] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [loadingMore, setLoadingMore] = useState(false);
  const [ready, setReady] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [guestsAllowed, setGuestsAllowed] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [viewer, setViewer] = useState<PageResponse["viewer"]>(null);
  const [formToken, setFormToken] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [body, setBody] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [replyCursors, setReplyCursors] = useState<Record<string, string | null>>({});
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");
  const [reported, setReported] = useState<Set<string>>(new Set());
  const field = "field";

  const loadPage = useCallback(async (nextCursor?: string, append = false) => {
    const query = new URLSearchParams({ sort });
    if (nextCursor) query.set("cursor", nextCursor);
    const response = await fetch(`/api/posts/${postId}/comments?${query}`);
    const data = await response.json() as PageResponse;
    if (!response.ok) throw new Error("loadFailed");
    setComments((current) => append ? [...current, ...data.comments] : data.comments);
    setCursor(data.nextCursor);
    setCount(data.count);
    setEnabled(data.commentsEnabled);
    setGuestsAllowed(data.guestsAllowed);
    setAuthenticated(data.authenticated);
    setViewer(data.viewer);
    setFormToken(data.formToken);
  }, [postId, setCount, sort]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      loadPage().catch(() => { if (active) setError(t("commentError")); })
        .finally(() => { if (active) setLoadedKey(`${postId}:${sort}`); });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [loadPage, postId, sort, t]);

  useEffect(() => {
    const readyTimer = window.setTimeout(() => setReady(true), 3000);
    const storageTimer = window.setTimeout(() => {
      renameLocalKey("inkwell-comment-name", "playsphereworld-comment-name");
      renameLocalKey("inkwell-comment-email", "playsphereworld-comment-email");
      try {
        const savedName = localStorage.getItem("playsphereworld-comment-name");
        const savedEmail = localStorage.getItem("playsphereworld-comment-email");
        if (savedName) setName(savedName);
        if (savedEmail) setEmail(savedEmail);
      } catch {
        setError(t("commentStorageError"));
      }
    }, 0);
    return () => {
      window.clearTimeout(readyTimer);
      window.clearTimeout(storageTimer);
    };
  }, [t]);

  const changeSort = (value: "newest" | "oldest") => {
    setSort(value);
    setCursor(null);
    setReplyCursors({});
    setComments([]);
  };

  const setOne = (id: string, patch: Partial<CommentRow>) => {
    setComments((items) => items.map((item) => item.id === id
      ? { ...item, ...patch }
      : { ...item, replies: item.replies?.map((reply) => reply.id === id ? { ...reply, ...patch } : reply) }));
  };

  const removeOne = (id: string) => {
    setComments((items) => items.filter((item) => item.id !== id).map((item) => {
      if (!item.replies?.some((reply) => reply.id === id)) return item;
      return { ...item, replies: item.replies.filter((reply) => reply.id !== id), replyCount: Math.max(0, item.replyCount - 1) };
    }));
  };

  const loadReplies = async (parentId: string, after?: string) => {
    const query = new URLSearchParams({ sort, parentId });
    if (after) query.set("cursor", after);
    const response = await fetch(`/api/posts/${postId}/comments?${query}`);
    if (!response.ok) throw new Error("loadFailed");
    const data = await response.json() as PageResponse;
    setFormToken(data.formToken);
    setComments((items) => items.map((item) => {
      if (item.id !== parentId) return item;
      const existing = new Map((item.replies ?? []).map((reply) => [reply.id, reply]));
      for (const reply of data.comments) existing.set(reply.id, reply);
      const replies = [...existing.values()].sort((a, b) => sort === "newest"
        ? b.createdAt.localeCompare(a.createdAt)
        : a.createdAt.localeCompare(b.createdAt));
      return { ...item, replies };
    }));
    setReplyCursors((value) => ({ ...value, [parentId]: data.nextCursor }));
  };

  const submitComment = async (event: React.FormEvent, parentId: string | null, text: string, clear: () => void) => {
    event.preventDefault();
    const commentText = text.trim();
    const displayName = authenticated ? viewer?.name ?? "" : name.trim();
    if (!commentText || (!authenticated && (displayName.length < 2 || displayName.length > 40))) return;
    if (findLink(commentText) || findLink(displayName)) return;

    setBusy(true);
    setError("");
    setStatusMessage("");
    const temporaryId = `temp-${crypto.randomUUID()}`;
    const optimistic: CommentRow = {
      id: temporaryId, author: { name: displayName, avatar: authenticated ? viewer?.avatar ?? null : null, isGuest: !authenticated },
      text: commentText, createdAt: new Date().toISOString(), editedAt: null, likes: 0, replyCount: 0,
      liked: false, canEdit: false, isPostAuthor: false, replies: [],
    };
    if (parentId) {
      setComments((items) => items.map((item) => item.id === parentId
        ? { ...item, replyCount: item.replyCount + 1, replies: sort === "newest" ? [optimistic, ...(item.replies ?? [])] : [...(item.replies ?? []), optimistic] }
        : item));
    } else {
      setComments((items) => sort === "newest" ? [optimistic, ...items] : [...items, optimistic]);
    }
    try {
      if (!authenticated) {
        try {
          localStorage.setItem("playsphereworld-comment-name", displayName);
          localStorage.setItem("playsphereworld-comment-email", email.trim());
        } catch {
          setError(t("commentStorageError"));
        }
      }
      const response = await fetch(`/api/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: authenticated ? undefined : displayName, email: authenticated ? undefined : email.trim(), text: commentText, parentId, website, formToken, language: locale }),
      });
      const data = await response.json() as { error?: string; comment?: CommentRow; pending?: boolean };
      if (!response.ok) throw new Error(data.error ?? "commentError");
      if (data.pending || !data.comment) {
        removeOne(temporaryId);
        setStatusMessage(t("commentAwaitingApproval"));
      } else {
        setOne(temporaryId, data.comment);
        setCount((value) => value + 1);
        setStatusMessage(t("commentPosted"));
      }
      clear();
      if (parentId) setReplyingTo(null);
    } catch (reason) {
      removeOne(temporaryId);
      const key = reason instanceof Error ? reason.message : "commentError";
      setError(key === "noLinks" ? t("linksNotAllowed") : key === "duplicate" ? t("commentDuplicate") : key === "rate" ? t("commentRate") : key === "tooFast" ? t("commentTooFast") : key === "name" ? t("commentNameError") : key === "closed" ? t("commentsClosed") : key === "guestsDisabled" ? t("guestsDisabled") : t("commentError"));
    } finally {
      setBusy(false);
    }
  };

  const toggleLike = async (item: CommentRow) => {
    const oldLiked = item.liked;
    const oldLikes = item.likes;
    setOne(item.id, { liked: !oldLiked, likes: Math.max(0, oldLikes + (oldLiked ? -1 : 1)) });
    try {
      const response = await fetch(`/api/comments/${item.id}/like`, { method: "POST" });
      if (!response.ok) throw new Error("commentError");
      const data = await response.json() as { liked: boolean; likes: number };
      setOne(item.id, { liked: data.liked, likes: data.likes });
    } catch {
      setOne(item.id, { liked: oldLiked, likes: oldLikes });
      setError(t("commentError"));
    }
  };

  const reportComment = async (item: CommentRow) => {
    try {
      const response = await fetch(`/api/comments/${item.id}/report`, { method: "POST" });
      if (!response.ok) throw new Error("commentError");
      setReported((value) => new Set(value).add(item.id));
      setStatusMessage(t("commentReported"));
    } catch {
      setError(t("commentError"));
    }
  };

  const saveEdit = async (event: React.FormEvent, item: CommentRow) => {
    event.preventDefault();
    if (findLink(editBody)) return;
    try {
      const response = await fetch(`/api/comments/${item.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: editBody, language: locale }),
      });
      const data = await response.json() as { error?: string; comment?: CommentRow };
      if (!response.ok || !data.comment) throw new Error(data.error ?? "commentError");
      setOne(item.id, { text: data.comment.text, editedAt: data.comment.editedAt, canEdit: data.comment.canEdit });
      setEditingId(null);
    } catch (reason) {
      const key = reason instanceof Error ? reason.message : "commentError";
      setError(key === "noLinks" ? t("linksNotAllowed") : t("commentError"));
    }
  };

  const deleteComment = async (item: CommentRow) => {
    if (!window.confirm(t("commentDeleteConfirm"))) return;
    try {
      const response = await fetch(`/api/comments/${item.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("commentError");
      removeOne(item.id);
      if (!item.author.isGuest) setCount((value) => Math.max(0, value - (item.replyCount + 1)));
      else setCount((value) => Math.max(0, value - 1));
    } catch {
      setError(t("commentError"));
    }
  };

  const canComment = enabled && (guestsAllowed || authenticated);
  const renderComment = (item: CommentRow, isReply = false) => {
    const isEditing = editingId === item.id;
    const activeText = isReply ? replyBody : "";
    const activeName = authenticated ? viewer?.name ?? "" : name;
    const blocked = !!findLink(activeText) || !!findLink(activeName);
    return (
      <li key={item.id} className={isReply ? "border-l border-line pl-4 sm:pl-6" : "py-6"}>
        <article>
          <div className="flex items-start gap-3">
            <Avatar name={item.author.name} src={item.author.avatar} size={36} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px]">
                <span className="text-ink [font-weight:500]">{item.author.name}</span>
                {item.isPostAuthor && <span className="rounded-full bg-green-tint px-2 py-0.5 text-[11px] text-green">{t("commentAuthorBadge")}</span>}
                <time dateTime={item.createdAt} className="text-[13px] text-ink-soft" suppressHydrationWarning>{relativeTime(item.createdAt, locale)}</time>
                {item.editedAt && <span className="text-[12px] text-ink-soft">{t("commentEdited")}</span>}
              </div>
              {isEditing ? (
                <form onSubmit={(event) => saveEdit(event, item)} className="mt-3 space-y-2">
                  <textarea value={editBody} onChange={(event) => setEditBody(event.target.value)} maxLength={1000} rows={3} className={`${field} resize-y`} />
                  {findLink(editBody) && <p className="text-[13px] text-red-600 dark:text-red-300" role="alert">{t("linksNotAllowed")}</p>}
                  <div className="flex gap-2"><button disabled={busy || !editBody.trim() || !!findLink(editBody)} className="pill-primary pill-sm">{t("saveEdit")}</button><button type="button" onClick={() => setEditingId(null)} className="pill-secondary pill-sm">{t("cancelEdit")}</button></div>
                </form>
              ) : (
                <p className="mt-2 whitespace-pre-line text-[15px] leading-6 text-ink [overflow-wrap:anywhere]">{item.text}</p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-1">
                <button type="button" onClick={() => toggleLike(item)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 text-[13px] text-ink-soft hover:bg-surface-2" aria-pressed={item.liked}>
                  <ThumbsUp size={15} strokeWidth={1.5} aria-hidden />{t("commentLike")} {item.likes > 0 && <span className="tabular-nums">{item.likes}</span>}
                </button>
                {!isReply && canComment && <button type="button" onClick={() => { setReplyingTo(replyingTo === item.id ? null : item.id); setError(""); }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 text-[13px] text-ink-soft hover:bg-surface-2"><MessageCircle size={15} strokeWidth={1.5} aria-hidden />{t("commentReply")}</button>}
                {!reported.has(item.id) && <button type="button" onClick={() => reportComment(item)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 text-[13px] text-ink-soft hover:bg-surface-2"><Flag size={14} strokeWidth={1.5} aria-hidden />{t("commentReport")}</button>}
                {reported.has(item.id) && <span className="px-2.5 text-[13px] text-ink-soft">{t("commentReported")}</span>}
                {item.canEdit && !isEditing && <button type="button" onClick={() => { setEditingId(item.id); setEditBody(item.text); }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 text-[13px] text-ink-soft hover:bg-surface-2"><Pencil size={14} strokeWidth={1.5} aria-hidden />{t("commentEdit")}</button>}
                {item.canEdit && <button type="button" onClick={() => deleteComment(item)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 text-[13px] text-ink-soft hover:bg-surface-2"><Trash2 size={14} strokeWidth={1.5} aria-hidden />{t("commentDelete")}</button>}
              </div>
            </div>
          </div>
          {!isReply && !!item.replies?.length && <ul className="ml-4 mt-4 space-y-4 sm:ml-6">{item.replies.map((reply) => renderComment(reply, true))}</ul>}
          {!isReply && (item.replyCount > (item.replies?.length ?? 0)) && (
            <button type="button" onClick={() => loadReplies(item.id, replyCursors[item.id] ?? undefined).catch(() => setError(t("commentError")))}
              className="ml-12 mt-2 min-h-9 text-[13px] text-green hover:underline">{replyCursors[item.id] ? t("loadMoreReplies") : t("showReplies", { n: item.replyCount })}</button>
          )}
          {!isReply && replyingTo === item.id && canComment && (
            <form onSubmit={(event) => submitComment(event, item.id, replyBody, () => setReplyBody(""))} className="relative ml-12 mt-4 space-y-3">
                <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden><label>Website<input tabIndex={-1} autoComplete="off" name="website" value={website} onChange={(event) => setWebsite(event.target.value)} /></label></div>
              <textarea value={replyBody} onChange={(event) => setReplyBody(event.target.value)} required maxLength={1000} rows={3} placeholder={t("writeReply")} className={`${field} resize-y`} />
              {(findLink(replyBody) || findLink(activeName)) && <p className="text-[13px] text-red-600 dark:text-red-300" role="alert">{t("linksNotAllowed")}</p>}
              <div className="flex items-center justify-between gap-3"><span className="text-[13px] tabular-nums text-ink-soft">{replyBody.length}/1000</span><button disabled={busy || !ready || !formToken || !replyBody.trim() || blocked} className="pill-primary pill-sm"><Send size={14} aria-hidden />{t("postComment")}</button></div>
            </form>
          )}
        </article>
      </li>
    );
  };

  const activeName = authenticated ? viewer?.name ?? "" : name;
  const linkDetected = !!findLink(body) || !!findLink(activeName);
  const loading = loadedKey !== `${postId}:${sort}`;
  const submitDisabled = busy || !ready || !formToken || !body.trim() || !!findLink(body) || !!findLink(activeName) || (!authenticated && (name.trim().length < 2 || name.trim().length > 40));

  return (
    <section id="responses" className="scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[24px] leading-tight tracking-[-0.02em] text-ink [font-weight:500]">{t("commentsHeading", { n: count })}</h2>
        <label className="relative inline-flex min-h-11 items-center rounded-full border border-line bg-canvas shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <span className="sr-only">{t("sortComments")}</span>
          <select value={sort} onChange={(event) => changeSort(event.target.value as "newest" | "oldest")} className="h-11 cursor-pointer appearance-none rounded-full bg-transparent pl-4 pr-10 text-[14px] text-ink outline-none [font-weight:500]">
            <option value="newest">{t("newestFirst")}</option><option value="oldest">{t("oldestFirst")}</option>
          </select>
          <ChevronDown size={16} strokeWidth={1.75} className="pointer-events-none absolute right-3 text-ink-soft" aria-hidden />
        </label>
      </div>

      {enabled ? (
        guestsAllowed || authenticated ? (
          <form onSubmit={(event) => submitComment(event, null, body, () => setBody(""))} className="tile relative mt-6 space-y-4 p-5 sm:p-6">
            <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden><label>Website<input tabIndex={-1} autoComplete="off" name="website" value={website} onChange={(event) => setWebsite(event.target.value)} /></label></div>
            {!authenticated && (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-[14px] text-ink"><span className="mb-1.5 block">{t("yourName")}</span>
                  <input required minLength={2} maxLength={40} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" className={field} /></label>
                <label className="block text-[14px] text-ink"><span className="mb-1.5 block">{t("commentEmail")}</span>
                  <input type="email" maxLength={320} value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" className={field} /></label>
              </div>
            )}
            {authenticated && viewer && <div className="flex items-center gap-2 text-[14px] text-ink"><Avatar name={viewer.name} src={viewer.avatar} size={28} /><span>{t("commentingAs", { name: viewer.name })}</span></div>}
            <label className="block text-[14px] text-ink"><span className="mb-1.5 block">{t("comment")}</span>
              <textarea required value={body} onChange={(event) => setBody(event.target.value)} maxLength={1000} placeholder={t("writeResponse")} rows={4} className={`${field} resize-y`} />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[13px] tabular-nums text-ink-soft">{body.length}/1000</span>
              <p className="text-[13px] text-ink-soft">{t("commentRules")}</p>
            </div>
            {linkDetected && <p className="text-[13px] text-red-600 dark:text-red-300" role="alert">{t("linksNotAllowed")}</p>}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-ink-soft">{t("commentModerationNote")}</p>
              <button disabled={submitDisabled} className="pill-primary pill-sm">
                {busy ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <Send size={14} aria-hidden />}{t("postComment")}
              </button>
            </div>
          </form>
        ) : <p className="tile mt-6 p-5 text-[14px] text-ink-soft">{t("guestsDisabled")}</p>
      ) : <p className="tile mt-6 p-5 text-[14px] text-ink-soft">{t("commentsClosed")}</p>}

      {statusMessage && <p className="mt-4 flex items-center gap-2 text-[14px] text-green" role="status"><Check size={16} aria-hidden />{statusMessage}</p>}
      {error && <p className="mt-4 text-[14px] text-red-600 dark:text-red-300" role="alert">{error}</p>}

      {loading ? (
        <ul className="mt-6 divide-y divide-line" aria-label={t("commentsLoading")}>
          {[0, 1, 2].map((n) => <li key={n} className="flex animate-pulse gap-3 py-6"><span className="h-9 w-9 rounded-full bg-surface-2" /><span className="flex-1 space-y-3 pt-1"><span className="block h-3 w-1/4 rounded bg-surface-2" /><span className="block h-3 w-4/5 rounded bg-surface-2" /><span className="block h-3 w-3/5 rounded bg-surface-2" /></span></li>)}
        </ul>
      ) : comments.length === 0 ? (
        <p className="mt-8 text-[15px] text-ink-soft">{t("commentEmpty")}</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">{comments.map((comment) => renderComment(comment))}</ul>
      )}
      {!loading && cursor && (
        <div className="mt-4 flex justify-center">
          <button type="button" disabled={loadingMore} onClick={async () => {
            setLoadingMore(true);
            try { await loadPage(cursor, true); } catch { setError(t("commentError")); }
            finally { setLoadingMore(false); }
          }} className="pill-secondary pill-sm">
            {loadingMore && <Loader2 size={15} className="animate-spin" aria-hidden />}{t("loadMoreComments")}
          </button>
        </div>
      )}
    </section>
  );
}
