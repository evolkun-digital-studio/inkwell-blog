import { z } from "zod";
import { getDb } from "@/db";
import { guard, logActivity, requireStaff } from "@/lib/auth";

const Body = z.object({ ids: z.array(z.string()).min(1).max(200), action: z.enum(["approve", "unapprove", "delete"]) });

/** Staff: moderate guest comments. */
export const POST = guard(async (req: Request) => {
  const user = await requireStaff();
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Nothing selected." }, { status: 400 });
  const { ids, action } = parsed.data;
  const db = await getDb();
  const sel = { _id: { $in: ids } };
  if (action === "delete") await db.comments.deleteMany(sel);
  else await db.comments.updateMany(sel, { $set: { status: action === "approve" ? "approved" : "pending" } });
  await logActivity(user.id, `${action === "delete" ? "deleted" : action === "approve" ? "approved" : "unapproved"} ${ids.length} comment(s)`);
  return Response.json({ ok: true });
});
