import { z } from "zod";
import { getDb, newId } from "@/db";
import { clientIp, hit } from "@/lib/api";
import { ensureVisitorId } from "@/lib/visitor";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const visitorId = await ensureVisitorId();
  if (hit(`hl:${visitorId}`, 20) || hit(`hl:ip:${clientIp(req)}`, 40)) return Response.json({ error: "Too many highlights." }, { status: 429 });
  const parsed = z.object({ text: z.string().trim().min(3).max(1000) }).safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Select text to highlight." }, { status: 400 });
  const db = await getDb();
  await db.highlights.insertOne({ _id: newId(), text: parsed.data.text, visitorId, postId: id });
  return Response.json({ ok: true });
}
