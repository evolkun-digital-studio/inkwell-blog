import type { DB } from "@/db";

/** Login IDs are an email address or any simple id such as "playsphereworld@admin" (no spaces, 3–200 characters). */
export const LOGIN_ID = /^[^\s]{3,200}$/;
export const normalizeLoginId = (s: string) => s.trim().toLowerCase();

/**
 * Deletes a staff account. Their articles (and drafts) move to `toUserId`, keeping the original
 * author name as the byline so nothing on the website changes. Their sessions end immediately.
 */
export async function removeStaffAccount(db: DB, userId: string, toUserId: string) {
  const user = await db.users.findOne({ _id: userId }, { projection: { name: 1 } });
  if (!user) return { moved: 0 };
  const name = user.name;
  // keep the visible author: set the byline where the post didn't have one
  await db.posts.updateMany({ authorId: userId, $or: [{ byline: null }, { byline: "" }] }, { $set: { byline: name } });
  const moved = await db.posts.updateMany({ authorId: userId }, { $set: { authorId: toUserId } });
  await db.sessions.deleteMany({ userId });
  await db.users.deleteOne({ _id: userId });
  return { moved: moved.modifiedCount };
}
