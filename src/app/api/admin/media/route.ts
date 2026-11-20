import { z } from "zod";
import { escapeRegex, getDb, newId } from "@/db";
import { guard, logActivity, requireStaff } from "@/lib/auth";
import { mediaUsage } from "@/lib/studio-queries";
import { setImageAlt } from "@/lib/media";

export const POST = guard(async (req: Request) => {
  await requireStaff();
  const b = z.object({ url: z.string().url().or(z.string().startsWith("/")), source: z.string().max(20), alt: z.string().max(300).optional(), attribution: z.string().max(800).optional() }).parse(await req.json());
  const db = await getDb();
  // the same link inserted twice stays one library item
  const existing = await db.mediaAssets.findOne({ url: b.url });
  if (existing) {
    if (b.alt && !existing.alt) await db.mediaAssets.updateOne({ _id: existing._id }, { $set: { alt: b.alt, updatedAt: new Date() } });
    return Response.json({ ...existing, id: existing._id });
  }
  const m = { _id: newId(), url: b.url, source: b.source, alt: b.alt ?? null, caption: null, attribution: b.attribution ?? null, createdAt: new Date() };
  await db.mediaAssets.insertOne(m);
  return Response.json({ ...m, id: m._id });
});

/** GET ?url=… — which articles use this image ("Used in"). */
export const GET = guard(async (req: Request) => {
  await requireStaff();
  const url = new URL(req.url).searchParams.get("url");
  if (!url) return Response.json({ error: "Missing url." }, { status: 400 });
  return Response.json({ usage: await mediaUsage(url) });
});

/**
 * PATCH — edit alt / caption / credit of a library item (by id, or by url from the image picker).
 * With `applyToPosts: true`, also rewrites the alt attribute in every article that uses the image (and cover alt).
 */
export const PATCH = guard(async (req: Request) => {
  const user = await requireStaff();
  const parsed = z.object({
    id: z.string().optional(), url: z.string().max(2000).optional(),
    alt: z.string().trim().max(150).optional(), caption: z.string().trim().max(300).nullable().optional(), attribution: z.string().max(800).nullable().optional(),
    applyToPosts: z.boolean().optional(),
  }).safeParse(await req.json().catch(() => ({})));
  if (!parsed.success || (!parsed.data.id && !parsed.data.url)) return Response.json({ error: "Invalid request." }, { status: 400 });
  const b = parsed.data;
  const db = await getDb();
  const item = b.id ? await db.mediaAssets.findOne({ _id: b.id }) : await db.mediaAssets.findOne({ url: b.url! });
  if (!item) return Response.json({ error: "Image not found in the library." }, { status: 404 });

  const set: Record<string, unknown> = { updatedAt: new Date() };
  if (b.alt !== undefined) set.alt = b.alt || null;
  if (b.caption !== undefined) set.caption = b.caption || null;
  if (b.attribution !== undefined) set.attribution = b.attribution || null;
  await db.mediaAssets.updateMany({ url: item.url }, { $set: set });

  let updatedPosts = 0;
  if (b.applyToPosts && b.alt) {
    const variants = [item.url, item.url.replace(/&/g, "&amp;")].map(escapeRegex).join("|");
    const posts = await db.posts.find({ deletedAt: null, $or: [{ coverImage: item.url }, { content: { $regex: `src="(${variants})"` } }] }, { projection: { content: 1, coverImage: 1 } }).toArray();
    for (const p of posts) {
      const { html, changed } = setImageAlt(p.content, item.url, b.alt);
      const cover = p.coverImage === item.url;
      if (!changed && !cover) continue;
      await db.posts.updateOne({ _id: p._id }, { $set: { ...(changed ? { content: html } : {}), ...(cover ? { coverAlt: b.alt } : {}), updatedAt: new Date() } });
      updatedPosts++;
    }
    if (updatedPosts) await logActivity(user.id, `updated image alt text in ${updatedPosts} article${updatedPosts === 1 ? "" : "s"}`, null, b.alt);
  }
  return Response.json({ ok: true, updatedPosts });
});

export const DELETE = guard(async (req: Request) => {
  await requireStaff();
  const { id } = z.object({ id: z.string() }).parse(await req.json());
  const db = await getDb();
  await db.mediaAssets.deleteOne({ _id: id });
  return Response.json({ ok: true });
});
