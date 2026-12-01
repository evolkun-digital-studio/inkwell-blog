import { getDb } from "@/db";
import { clientIp, hit } from "@/lib/api";
import { ensureVisitorId } from "@/lib/visitor";

/**
 * Counts one read of a published story. Translations count towards the canonical (English) post so the
 * "Most viewed" ranking is language-independent. The client sends this once per browser session.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const visitorId = await ensureVisitorId();
  if (hit(`view:${visitorId}:${id}`, 2, 600_000) || hit(`view:ip:${clientIp(req)}`, 120)) return Response.json({ counted: false });
  const db = await getDb();
  const post = await db.posts.findOne({ _id: id, status: "published", deletedAt: null }, { projection: { translationGroupId: 1, locale: 1 } });
  if (!post) return Response.json({ error: "Story not found." }, { status: 404 });
  const canonical = post.translationGroupId && post.locale !== "en"
    ? await db.posts.findOne({ translationGroupId: post.translationGroupId, locale: "en", status: "published", deletedAt: null }, { projection: { _id: 1 } })
    : null;
  await db.posts.updateOne({ _id: canonical?._id ?? id }, { $inc: { views: 1 } });
  return Response.json({ counted: true });
}
