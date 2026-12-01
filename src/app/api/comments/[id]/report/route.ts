import { getDb } from "@/db";
import { ensureVisitorId } from "@/lib/visitor";
import { consumeDbRateLimit, rateLimitResponse, requestActor } from "@/lib/rate-limit";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await getDb();
  const visitorId = await ensureVisitorId();
  const repeated = await consumeDbRateLimit(db, { namespace: `comment-report:${id}`, actors: [`visitor:${visitorId}`], limit: 1, windowMs: 86_400_000 });
  const abuse = await consumeDbRateLimit(db, { namespace: "comment-report", actors: [requestActor(req)], limit: 20, windowMs: 3600_000 });
  if (repeated.limited || abuse.limited) return rateLimitResponse(Math.max(repeated.retryAfter, abuse.retryAfter));
  const result = await db.comments.updateOne({ _id: id, status: "visible" }, { $set: { reported: true, reportedAt: new Date() } });
  if (!result.matchedCount) return Response.json({ error: "notFound" }, { status: 404 });
  return Response.json({ ok: true });
}
