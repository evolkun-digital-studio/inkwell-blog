import { getDb } from "@/db";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await getDb();
  const result = await db.comments.updateOne({ _id: id, status: "visible" }, { $set: { reported: true, reportedAt: new Date() } });
  if (!result.matchedCount) return Response.json({ error: "notFound" }, { status: 404 });
  return Response.json({ ok: true });
}
