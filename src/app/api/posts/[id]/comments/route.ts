import { z } from "zod";
import { getDb, newId } from "@/db";
import { clientIp, hit } from "@/lib/api";

const Body = z.object({
  name: z.string().trim().min(1).max(60),
  body: z.string().trim().min(1).max(2000),
  website: z.string().optional(), // honeypot — humans never see or fill this
});

/** Guest comment. Stored as "pending"; it only appears on the site after an admin approves it. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ip = clientIp(req);
  if (hit(`comment:${ip}`, 5, 10 * 60_000)) {
    return Response.json({ error: "rate" }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  // Bots fill every field: pretend it worked, store nothing.
  if (parsed.data.website) return Response.json({ ok: true, pending: true });
  const db = await getDb();
  const post = await db.posts.findOne({ _id: id, status: "published", deletedAt: null }, { projection: { _id: 1 } });
  if (!post) return Response.json({ error: "notFound" }, { status: 404 });
  await db.comments.insertOne({
    _id: newId(), name: parsed.data.name, body: parsed.data.body, status: "pending", postId: id, createdAt: new Date(),
  });
  return Response.json({ ok: true, pending: true });
}
