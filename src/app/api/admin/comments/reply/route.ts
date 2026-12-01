import { z } from "zod";
import { getDb, newId } from "@/db";
import { guard, requireStaff } from "@/lib/auth";
import { requestActor } from "@/lib/rate-limit";
import { findLink } from "@/lib/comments/noLinks";
import { cleanCommentText, hashPrivate, maskProfanity } from "@/lib/comments/security";

const Body = z.object({
  commentId: z.string(),
  text: z.string().min(1).max(5000),
  language: z.enum(["en", "nl", "fr", "ar", "pt"]).default("en"),
});
const messages = {
  en: "Links aren't allowed in comments.", nl: "Links zijn niet toegestaan in reacties.",
  fr: "Les liens ne sont pas autorisés dans les commentaires.", ar: "الروابط غير مسموح بها في التعليقات.",
  pt: "Links não são permitidos nos comentários.",
};

export const POST = guard(async (req: Request) => {
  const user = await requireStaff();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  const { commentId, language } = parsed.data;
  if (findLink(user.name) || findLink(parsed.data.text)) return Response.json({ error: "noLinks", message: messages[language] }, { status: 422 });
  const text = cleanCommentText(parsed.data.text);
  if (!text || text.length > 1000) return Response.json({ error: "invalid" }, { status: 400 });
  const db = await getDb();
  const target = await db.comments.findOne({ _id: commentId, status: "visible" });
  if (!target) return Response.json({ error: "notFound" }, { status: 404 });
  const rootId = target.parentId ?? target._id;
  const root = target.parentId ? await db.comments.findOne({ _id: rootId, status: "visible", parentId: null }, { projection: { _id: 1 } }) : target;
  if (!root) return Response.json({ error: "notFound" }, { status: 404 });
  const now = new Date();
  const reply = {
    _id: newId(), postId: target.postId, parentId: rootId,
    author: { userId: user.id, name: user.name, avatar: user.avatar, isGuest: false, isPostAuthor: true },
    emailHash: null, text: maskProfanity(text, language), status: "visible" as const, likes: 0,
    ipHash: hashPrivate(requestActor(req)), userAgent: req.headers.get("user-agent")?.slice(0, 512) ?? "",
    language, createdAt: now, updatedAt: now, editedAt: null, reported: false,
  };
  await db.comments.insertOne(reply);
  return Response.json({ ok: true, id: reply._id }, { status: 201 });
});
