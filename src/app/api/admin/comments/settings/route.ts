import { z } from "zod";
import { getDb } from "@/db";
import { guard, logActivity, requireStaff } from "@/lib/auth";

const Body = z.object({ postId: z.string(), enabled: z.boolean() });

export const PUT = guard(async (req: Request) => {
  const user = await requireStaff();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid settings." }, { status: 400 });
  const db = await getDb();
  const result = await db.posts.updateOne({ _id: parsed.data.postId }, { $set: { commentsEnabled: parsed.data.enabled, updatedAt: new Date() } });
  if (!result.matchedCount) return Response.json({ error: "Article not found." }, { status: 404 });
  await logActivity(user.id, `${parsed.data.enabled ? "enabled" : "disabled"} comments`, parsed.data.postId);
  return Response.json({ ok: true });
});
