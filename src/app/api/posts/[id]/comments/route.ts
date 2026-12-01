import { z } from "zod";
import type { Filter } from "mongodb";
import { getDb, newId } from "@/db";
import type { Comment, Doc } from "@/db/schema";
import { getCurrentUser, isStaff } from "@/lib/auth";
import { findLink } from "@/lib/comments/noLinks";
import { cleanCommentName, cleanCommentText, commentRateLimited, createCommentFormToken, hashPrivate, hashPrivateCandidates, maskProfanity, validateCommentFormToken } from "@/lib/comments/security";
import { getSettings } from "@/lib/settings";
import { ensureVisitorId, getVisitorId } from "@/lib/visitor";
import { rateLimitResponse, requestActor } from "@/lib/rate-limit";

const LOCALES = ["en", "nl", "fr", "ar", "pt"] as const;
const NO_LINK_MESSAGE: Record<(typeof LOCALES)[number], string> = {
  en: "Links aren't allowed in comments.",
  nl: "Links zijn niet toegestaan in reacties.",
  fr: "Les liens ne sont pas autorisés dans les commentaires.",
  ar: "الروابط غير مسموح بها في التعليقات.",
  pt: "Links não são permitidos nos comentários.",
};
const Body = z.object({
  name: z.string().max(200).optional(),
  email: z.string().trim().email().max(320).optional().or(z.literal("")),
  text: z.string().min(1).max(5000),
  parentId: z.string().nullable().optional(),
  website: z.string().max(500).optional(),
  formToken: z.string().max(200),
  language: z.enum(LOCALES).default("en"),
});
const PAGE_SIZE = 20;

function cursorFor(comment: { createdAt: Date; _id: string }) {
  return `${comment.createdAt.getTime()}_${comment._id}`;
}

function parseCursor(cursor: string | null) {
  if (!cursor) return null;
  const split = cursor.indexOf("_");
  if (split < 1) return null;
  const time = Number(cursor.slice(0, split));
  const id = cursor.slice(split + 1);
  const createdAt = new Date(time);
  return Number.isFinite(time) && Number.isFinite(createdAt.getTime()) && id ? { createdAt, id } : null;
}

function toPublicComment(row: {
  _id: string; author: { userId: string | null; name: string; avatar: string | null; isGuest: boolean; isPostAuthor?: boolean };
  text: string; createdAt: Date; updatedAt: Date; editedAt: Date | null; likes: number; status: string;
}, currentUserId: string | null, postAuthorId: string, replyCount: number, liked: boolean) {
  return {
    id: row._id,
    author: { name: row.author.name, avatar: row.author.avatar, isGuest: row.author.isGuest },
    text: row.text,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    editedAt: row.editedAt,
    likes: row.likes,
    status: row.status,
    isPostAuthor: row.author.isPostAuthor === true || row.author.userId === postAuthorId,
    replyCount,
    liked,
    canEdit: !!currentUserId && row.author.userId === currentUserId && Date.now() - row.createdAt.getTime() <= 15 * 60_000,
  };
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const db = await getDb();
  const post = await db.posts.findOne({ _id: id, deletedAt: null }, { projection: { _id: 1, status: 1, commentsEnabled: 1, locale: 1, authorId: 1 } });
  if (!post || (post.status !== "published" && !isStaff(user))) return Response.json({ error: "notFound" }, { status: 404 });

  const settings = await getSettings();
  const enabled = post.commentsEnabled !== false;

  const url = new URL(req.url);
  const sort = url.searchParams.get("sort") === "oldest" ? "oldest" : "newest";
  const parentId = url.searchParams.get("parentId");
  const cursor = parseCursor(url.searchParams.get("cursor"));
  if (url.searchParams.has("cursor") && !cursor) return Response.json({ error: "invalidCursor" }, { status: 400 });

  let filter: Filter<Doc<Comment>> = { postId: id, status: "visible", parentId: parentId ?? null };
  if (parentId) {
    const parent = await db.comments.findOne({ _id: parentId, postId: id, parentId: null, status: "visible" }, { projection: { _id: 1 } });
    if (!parent) return Response.json({ error: "notFound" }, { status: 404 });
  }
  if (cursor) {
    const operator = sort === "newest" ? "$lt" : "$gt";
    filter = { ...filter, $or: [{ createdAt: { [operator]: cursor.createdAt } }, { createdAt: cursor.createdAt, _id: { [operator]: cursor.id } }] };
  }

  const direction = sort === "newest" ? -1 : 1;
  const rows = await db.comments.find(filter).sort({ createdAt: direction, _id: direction }).limit(PAGE_SIZE + 1).toArray();
  const hasMore = rows.length > PAGE_SIZE;
  const page = hasMore ? rows.slice(0, PAGE_SIZE) : rows;
  const rootIds = parentId ? [] : page.map((row) => row._id);
  const replyCounts = rootIds.length
    ? await db.comments.aggregate<{ _id: string; count: number }>([
      { $match: { postId: id, status: "visible", parentId: { $in: rootIds } } },
      { $group: { _id: "$parentId", count: { $sum: 1 } } },
    ]).toArray()
    : [];
  const replyCountMap = new Map(replyCounts.map((entry) => [entry._id, entry.count]));
  const replyRows = await Promise.all(rootIds.map(async (rootId) => [
    rootId,
    await db.comments.find({ postId: id, status: "visible", parentId: rootId }).sort({ createdAt: direction, _id: direction }).limit(3).toArray(),
  ] as const));
  const repliesByRoot = new Map(replyRows);
  const visitorId = await getVisitorId();
  const actorId = user ? `user:${user.id}` : visitorId ? `device:${visitorId}` : null;
  const publicRows = [...page, ...replyRows.flatMap(([, replies]) => replies)];
  const likedIds = actorId && publicRows.length
    ? new Set((await db.commentLikes.find({ actorId, commentId: { $in: publicRows.map((row) => row._id) } }, { projection: { commentId: 1 } }).toArray()).map((like) => like.commentId))
    : new Set<string>();
  const count = await db.comments.countDocuments({ postId: id, status: "visible" });

  return Response.json({
    comments: page.map((row) => ({
      ...toPublicComment(row, user?.id ?? null, post.authorId, replyCountMap.get(row._id) ?? 0, likedIds.has(row._id)),
      replies: (repliesByRoot.get(row._id) ?? []).map((reply) => toPublicComment(reply, user?.id ?? null, post.authorId, 0, likedIds.has(reply._id))),
    })),
    nextCursor: hasMore && page.length ? cursorFor(page[page.length - 1]) : null,
    count,
    formToken: createCommentFormToken(),
    commentsEnabled: enabled,
    guestsAllowed: settings.comments.guestsAllowed,
    authenticated: !!user,
    viewer: user ? { name: user.name, avatar: user.avatar } : null,
    sort,
  });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const raw = await req.json().catch(() => null);
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  const input = parsed.data;
  const name = input.name === undefined ? "" : cleanCommentName(input.name);
  const text = cleanCommentText(input.text);
  if (text.length < 1 || text.length > 1000) {
    return Response.json({ error: "invalid" }, { status: 400 });
  }
  if (input.website?.trim()) return Response.json({ ok: true, pending: true });

  const user = await getCurrentUser();
  const displayName = user?.name ?? name;
  if (findLink(user?.name ?? input.name ?? "") || findLink(input.text)) {
    return Response.json({ error: "noLinks", message: NO_LINK_MESSAGE[input.language] }, { status: 422 });
  }
  const formTokenStatus = validateCommentFormToken(input.formToken);
  if (formTokenStatus) return Response.json({ error: formTokenStatus === "invalid" ? "invalid" : "tooFast" }, { status: formTokenStatus === "invalid" ? 400 : 422 });
  if (!user && (name.length < 2 || name.length > 40)) return Response.json({ error: "name" }, { status: 400 });
  const db = await getDb();
  const post = await db.posts.findOne({ _id: id, status: "published", deletedAt: null }, { projection: { _id: 1, locale: 1, commentsEnabled: 1, authorId: 1 } });
  if (!post) return Response.json({ error: "notFound" }, { status: 404 });
  if (post.commentsEnabled === false) return Response.json({ error: "closed" }, { status: 403 });
  const settings = await getSettings();
  if (!user && !settings.comments.guestsAllowed) return Response.json({ error: "guestsDisabled" }, { status: 403 });

  const visitorId = await ensureVisitorId();
  const actor = requestActor(req);
  const ipHash = hashPrivate(actor);
  const ipHashes = hashPrivateCandidates(actor);
  if (await commentRateLimited(db, ipHash, user?.id ?? null)) return rateLimitResponse(60);

  const email = input.email?.trim().toLowerCase();
  const emailHash = email ? hashPrivate(email) : null;
  const emailHashes = email ? hashPrivateCandidates(email) : [];
  const safeText = maskProfanity(text, input.language);
  const duplicateKey = user
    ? { "author.userId": user.id }
    : emailHash ? { emailHash: { $in: emailHashes } } : { ipHash: { $in: ipHashes } };
  const duplicate = await db.comments.findOne({
    ...duplicateKey,
    text: { $regex: `^${safeText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
    createdAt: { $gte: new Date(Date.now() - 10 * 60_000) },
  }, { projection: { _id: 1 } });
  if (duplicate) return Response.json({ error: "duplicate" }, { status: 409 });

  let parentId: string | null = null;
  if (input.parentId) {
    const parent = await db.comments.findOne({ _id: input.parentId, postId: id, parentId: null, status: "visible" }, { projection: { _id: 1 } });
    if (!parent) return Response.json({ error: "invalidParent" }, { status: 400 });
    parentId = parent._id;
  }
  let status: "visible" | "pending" = "visible";
  if (!user && settings.comments.approveNewGuests) {
    const priorVisible = await db.comments.findOne({
      status: "visible", "author.isGuest": true,
      $or: [{ ipHash: { $in: ipHashes } }, ...(emailHash ? [{ emailHash: { $in: emailHashes } }] : [])],
    }, { projection: { _id: 1 } });
    if (!priorVisible) status = "pending";
  }

  const now = new Date();
  const author = user
    ? { userId: user.id, name: user.name, avatar: user.avatar, isGuest: false }
    : { userId: null, name: displayName, avatar: null, isGuest: true };
  const comment = {
    _id: newId(), postId: id, parentId, author, emailHash,
    text: safeText, status, likes: 0, ipHash,
    userAgent: req.headers.get("user-agent")?.slice(0, 512) ?? "",
    language: input.language || post.locale, createdAt: now, updatedAt: now, editedAt: null, reported: false,
  };
  await db.comments.insertOne(comment);
  return Response.json({
    comment: toPublicComment(comment, user?.id ?? null, post.authorId, 0, false),
    pending: status === "pending",
    message: status === "pending" ? "awaitingApproval" : "posted",
  }, { status: 201 });
}
