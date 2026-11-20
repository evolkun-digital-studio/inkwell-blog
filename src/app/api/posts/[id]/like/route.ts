import { getDb, isDuplicate, newId } from "@/db";
import { clientIp, hit } from "@/lib/api";
import { ensureVisitorId } from "@/lib/visitor";

/** Anonymous like toggle, keyed by the inkwell_vid visitor cookie. Returns the new state and total. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const visitorId = await ensureVisitorId();
  if (hit(`like:v:${visitorId}`, 30) || hit(`like:ip:${clientIp(req)}`, 60)) {
    return Response.json({ error: "Too many likes — slow down a little." }, { status: 429 });
  }
  const db = await getDb();
  const post = await db.posts.findOne({ _id: id, status: "published", deletedAt: null }, { projection: { _id: 1 } });
  if (!post) return Response.json({ error: "Story not found." }, { status: 404 });

  const removed = await db.likes.deleteOne({ visitorId, postId: id });
  let liked = false;
  if (removed.deletedCount === 0) {
    try { await db.likes.insertOne({ _id: newId(), visitorId, postId: id, createdAt: new Date() }); liked = true; }
    catch (e) { if (!isDuplicate(e)) throw e; liked = true; }
  }
  // recount instead of $inc so the number can never drift
  const likes = await db.likes.countDocuments({ postId: id });
  await db.posts.updateOne({ _id: id }, { $set: { likes } });
  return Response.json({ liked, likes });
}
