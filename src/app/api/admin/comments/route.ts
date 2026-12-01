import { z } from "zod";
import { getDb } from "@/db";
import { guard, logActivity, requireStaff } from "@/lib/auth";

const Body = z.object({
  ids: z.array(z.string()).min(1).max(200),
  action: z.enum(["approve", "hide", "delete"]),
});

export const POST = guard(async (req: Request) => {
  const user = await requireStaff();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Nothing selected." }, { status: 400 });
  const { ids, action } = parsed.data;
  const db = await getDb();
  const selection = { _id: { $in: ids } };
  if (action === "delete") {
    const children = await db.comments.find({ parentId: { $in: ids } }, { projection: { _id: 1 } }).toArray();
    await db.comments.deleteMany(selection);
    await db.comments.deleteMany({ parentId: { $in: ids } });
    await db.commentLikes.deleteMany({ commentId: { $in: [...ids, ...children.map((child) => child._id)] } });
  } else {
    const roots = await db.comments.find({ _id: { $in: ids }, parentId: null }, { projection: { _id: 1 } }).toArray();
    await db.comments.updateMany(selection, { $set: { status: action === "approve" ? "visible" : "hidden" } });
    if (action === "hide" && roots.length) {
      await db.comments.updateMany({ parentId: { $in: roots.map((root) => root._id) }, status: "visible" }, { $set: { status: "hidden", hiddenByParent: true } });
    }
    if (action === "approve" && roots.length) {
      await db.comments.updateMany(
        { parentId: { $in: roots.map((root) => root._id) }, status: "hidden", hiddenByParent: true },
        { $set: { status: "visible" }, $unset: { hiddenByParent: "" } },
      );
    }
  }
  await logActivity(user.id, `${action === "delete" ? "deleted" : action === "approve" ? "approved" : "hid"} ${ids.length} comment(s)`);
  return Response.json({ ok: true });
});
