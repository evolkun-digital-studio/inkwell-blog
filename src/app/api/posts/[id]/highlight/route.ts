import { z } from "zod";
import { getDb, newId } from "@/db";
import { ensureVisitorId } from "@/lib/visitor";
import { consumeDbRateLimit, rateLimitResponse, requestActor } from "@/lib/rate-limit";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const visitorId = await ensureVisitorId();
  const parsed = z.object({ text: z.string().trim().min(3).max(1000) }).safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Select text to highlight." }, { status: 400 });
  const db = await getDb();
  const rate = await consumeDbRateLimit(db, { namespace: "highlight", actors: [requestActor(req), `visitor:${visitorId}`], limit: 20, windowMs: 60_000 });
  if (rate.limited) return rateLimitResponse(rate.retryAfter, "Too many highlights.");
  await db.highlights.insertOne({ _id: newId(), text: parsed.data.text, visitorId, postId: id });
  return Response.json({ ok: true });
}
