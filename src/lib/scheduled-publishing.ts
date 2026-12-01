import { timingSafeEqual } from "node:crypto";
import type { DB } from "@/db";

export function authorizeScheduledPublish(req: Request, secret = process.env.SCHEDULE_PUBLISH_SECRET) {
  if (!secret || secret.length < 32) return false;
  const supplied = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const expected = Buffer.from(secret);
  const actual = Buffer.from(supplied);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Atomic and idempotent: only rows still scheduled at the update instant are changed. */
export async function publishDuePosts(db: DB, now = new Date()) {
  const result = await db.posts.updateMany(
    { status: "scheduled", deletedAt: null, scheduledAt: { $ne: null, $lte: now } },
    [{ $set: { status: "published", publishedAt: "$scheduledAt", updatedAt: now } }],
  );
  return result.modifiedCount;
}
