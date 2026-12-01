import { getDb } from "@/db";
import { guard, requireStaff } from "@/lib/auth";
import { sanitizeRichHtml } from "@/lib/sanitize-html";

export const GET = guard(async (_: Request, { params }: { params: Promise<{ id: string }> }) => {
  await requireStaff();
  const { id } = await params;
  const db = await getDb();
  const rows = await db.revisions.find({ postId: id }).sort({ createdAt: -1 }).limit(50).toArray();
  const users = new Map((await db.users.find({ _id: { $in: [...new Set(rows.map((r) => r.userId).filter(Boolean) as string[])] } }, { projection: { name: 1 } }).toArray()).map((u) => [u._id, u.name]));
  return Response.json({ revisions: rows.map((r) => ({ id: r._id, title: r.title, subtitle: r.subtitle, content: sanitizeRichHtml(r.content), note: r.note, createdAt: r.createdAt, name: r.userId ? users.get(r.userId) ?? null : null })) });
});
