import { z } from "zod";
import { getDb, newId } from "@/db";
import { guard, isAdmin, logActivity, requireStaff } from "@/lib/auth";

const Body = z.object({
  ids: z.array(z.string()).min(1).max(200),
  action: z.enum(["trash", "restore", "delete", "publish", "unpublish", "draft", "duplicate", "feature", "unfeature"]),
});

export const POST = guard(async (req: Request) => {
  const user = await requireStaff();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Nothing selected." }, { status: 400 });
  const { ids, action } = parsed.data;
  const db = await getDb();
  const sel = { _id: { $in: ids } };
  const now = new Date();
  const titles = await db.posts.find(sel, { projection: { title: 1 } }).toArray();

  switch (action) {
    case "trash": await db.posts.updateMany(sel, { $set: { deletedAt: now } }); break;
    case "restore": await db.posts.updateMany(sel, { $set: { deletedAt: null } }); break;
    case "delete": {
      if (!isAdmin(user)) return Response.json({ error: "Only admins can delete permanently." }, { status: 403 });
      const doomed = (await db.posts.find({ ...sel, deletedAt: { $ne: null } }, { projection: { _id: 1 } }).toArray()).map((p) => p._id);
      const by = { postId: { $in: doomed } };
      const commentIds = (await db.comments.find(by, { projection: { _id: 1 } }).toArray()).map((comment) => comment._id);
      await Promise.all([db.posts.deleteMany({ _id: { $in: doomed } }), db.likes.deleteMany(by),
        db.commentLikes.deleteMany({ commentId: { $in: commentIds } }), db.comments.deleteMany(by),
        db.highlights.deleteMany(by), db.revisions.deleteMany(by), db.plagiarismReports.deleteMany(by)]);
      await logActivity(user.id, `deleted ${doomed.length} article(s) permanently`);
      return Response.json({ ok: true });
    }
    case "publish": await db.posts.updateMany(sel, { $set: { status: "published", publishedAt: now, scheduledAt: null } }); break;
    case "unpublish": await db.posts.updateMany(sel, { $set: { status: "unpublished" } }); break;
    case "draft": await db.posts.updateMany(sel, { $set: { status: "draft", scheduledAt: null } }); break;
    case "feature": await db.posts.updateMany(sel, { $set: { isFeatured: true } }); break;
    case "unfeature": await db.posts.updateMany(sel, { $set: { isFeatured: false } }); break;
    case "duplicate": {
      const rows = await db.posts.find(sel).toArray();
      const created: string[] = [];
      for (const r of rows) {
        const _id = newId();
        await db.posts.insertOne({
          ...r, _id, title: `${r.title} (copy)`, slug: `${r.slug}-copy-${_id.slice(0, 4)}`, status: "draft", publishedAt: null, scheduledAt: null,
          deletedAt: null, likes: 0, views: 0, translationGroupId: null, authorId: user.id, createdAt: now, updatedAt: now,
        });
        created.push(_id);
      }
      await logActivity(user.id, `duplicated ${rows.length} article(s)`);
      return Response.json({ ok: true, created });
    }
  }
  for (const t of titles) await logActivity(user.id, action === "trash" ? "moved to trash" : action === "restore" ? "restored" : action, t._id, t.title);
  return Response.json({ ok: true });
});
