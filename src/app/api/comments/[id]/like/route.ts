import { getDb, isDuplicate, newId } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { ensureVisitorId } from "@/lib/visitor";
import { consumeDbRateLimit, rateLimitResponse, requestActor } from "@/lib/rate-limit";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const visitorId = await ensureVisitorId();
  const actorId = user ? `user:${user.id}` : `device:${visitorId}`;
  const db = await getDb();
  const rate = await consumeDbRateLimit(db, { namespace: "comment-like", actors: [requestActor(req), actorId], limit: 60, windowMs: 60_000 });
  if (rate.limited) return rateLimitResponse(rate.retryAfter);
  const comment = await db.comments.findOne({ _id: id, status: "visible" }, { projection: { _id: 1 } });
  if (!comment) return Response.json({ error: "notFound" }, { status: 404 });

  const removed = await db.commentLikes.deleteOne({ commentId: id, actorId });
  let liked = false;
  if (removed.deletedCount === 0) {
    try {
      await db.commentLikes.insertOne({ _id: newId(), commentId: id, actorId, createdAt: new Date() });
      liked = true;
    } catch (error) {
      if (!isDuplicate(error)) throw error;
      liked = true;
    }
  }
  const likes = await db.commentLikes.countDocuments({ commentId: id });
  await db.comments.updateOne({ _id: id }, { $set: { likes } });
  return Response.json({ liked, likes });
}
