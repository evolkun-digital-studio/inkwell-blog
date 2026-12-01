import { z } from "zod";
import { getDb } from "@/db";
import { guard, requireUser } from "@/lib/auth";
import { findLink } from "@/lib/comments/noLinks";
import { cleanCommentText, maskProfanity } from "@/lib/comments/security";

const Body = z.object({
  text: z.string().min(1).max(5000),
  language: z.enum(["en", "nl", "fr", "ar", "pt"]).default("en"),
});
const messages = {
  en: "Links aren't allowed in comments.", nl: "Links zijn niet toegestaan in reacties.",
  fr: "Les liens ne sont pas autorisés dans les commentaires.", ar: "الروابط غير مسموح بها في التعليقات.",
  pt: "Links não são permitidos nos comentários.",
};

export const PATCH = guard(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  if (findLink(parsed.data.text)) return Response.json({ error: "noLinks", message: messages[parsed.data.language] }, { status: 422 });
  const text = cleanCommentText(parsed.data.text);
  if (!text || text.length > 1000) return Response.json({ error: "invalid" }, { status: 400 });

  const db = await getDb();
  const comment = await db.comments.findOne({
    _id: id, "author.userId": user.id, createdAt: { $gte: new Date(Date.now() - 15 * 60_000) },
  });
  if (!comment) return Response.json({ error: "notEditable" }, { status: 404 });
  const updatedAt = new Date();
  const safeText = maskProfanity(text, parsed.data.language);
  await db.comments.updateOne({ _id: id }, { $set: { text: safeText, updatedAt, editedAt: updatedAt } });
  return Response.json({ comment: { id, author: { name: comment.author.name, avatar: comment.author.avatar, isGuest: comment.author.isGuest }, text: safeText, createdAt: comment.createdAt, updatedAt, editedAt: updatedAt, likes: comment.likes, status: comment.status, replyCount: 0, liked: false, canEdit: true } });
});

export const DELETE = guard(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await params;
  const db = await getDb();
  const comment = await db.comments.findOne({
    _id: id, "author.userId": user.id, createdAt: { $gte: new Date(Date.now() - 15 * 60_000) },
  }, { projection: { _id: 1, parentId: 1 } });
  if (!comment) return Response.json({ error: "notDeletable" }, { status: 404 });
  let childIds: string[] = [];
  if (!comment.parentId) {
    childIds = (await db.comments.find({ parentId: id }, { projection: { _id: 1 } }).toArray()).map((child) => child._id);
    await db.comments.deleteMany({ parentId: id });
  }
  await db.comments.deleteOne({ _id: id });
  await db.commentLikes.deleteMany({ commentId: { $in: [id, ...childIds] } });
  return Response.json({ ok: true, id });
});
