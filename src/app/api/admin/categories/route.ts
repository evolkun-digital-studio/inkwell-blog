import { z } from "zod";
import { getDb, isDuplicate, newId } from "@/db";
import { guard, logActivity, requireAdmin, requireStaff } from "@/lib/auth";
import { CATEGORY_ICONS } from "@/lib/category-icons";
import { slugify } from "@/lib/utils";

const L = z.object({ en: z.string().trim().max(120), nl: z.string().trim().max(120), fr: z.string().trim().max(120) });
const LDesc = z.object({ en: z.string().trim().max(400), nl: z.string().trim().max(400), fr: z.string().trim().max(400) });
const Fields = z.object({
  slug: z.string().trim().max(60).optional(),
  name: L,
  description: LDesc.optional(),
  icon: z.string().max(40).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  coverImage: z.string().max(2000).nullable().optional(),
  coverAlt: z.string().max(150).nullable().optional(),
});

const firstName = (n: z.infer<typeof L>) => n.en || n.nl || n.fr;
const fill = (n: z.infer<typeof L>) => { const f = firstName(n); return { en: n.en || f, nl: n.nl || f, fr: n.fr || f }; };

async function freeSlug(base: string, excludeId?: string) {
  const db = await getDb();
  let slug = base || "category", i = 2;
  while (await db.categories.findOne({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) }, { projection: { _id: 1 } })) slug = `${base}-${i++}`;
  return slug;
}

/** Create a category (staff — the editor can create one inline). */
export const POST = guard(async (req: Request) => {
  const user = await requireStaff();
  const parsed = Fields.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success || !firstName(parsed.data.name)) return Response.json({ error: "A category needs a name." }, { status: 400 });
  const b = parsed.data;
  if (b.coverImage && !(b.coverAlt ?? "").trim()) return Response.json({ error: "Add alt text for the cover image." }, { status: 400 });
  const db = await getDb();
  const last = await db.categories.find({}, { projection: { order: 1 } }).sort({ order: -1 }).limit(1).toArray();
  const now = new Date();
  const doc = {
    _id: newId(), slug: await freeSlug(slugify(b.slug || firstName(b.name)).slice(0, 60)), name: fill(b.name),
    description: b.description ?? { en: "", nl: "", fr: "" }, icon: b.icon && CATEGORY_ICONS[b.icon] ? b.icon : "folder",
    color: b.color ?? "#4E6B44", coverImage: b.coverImage ?? null, coverAlt: b.coverAlt ?? null, order: (last[0]?.order ?? -1) + 1, createdAt: now, updatedAt: now,
  };
  try { await db.categories.insertOne(doc); } catch (e) {
    if (isDuplicate(e)) return Response.json({ error: "That link (slug) is already used." }, { status: 409 });
    throw e;
  }
  await logActivity(user.id, "created category", doc._id, doc.name.en);
  return Response.json({ id: doc._id, slug: doc.slug, name: doc.name });
});

/** Update a category (admin). */
export const PATCH = guard(async (req: Request) => {
  const user = await requireAdmin();
  const parsed = Fields.extend({ id: z.string() }).safeParse(await req.json().catch(() => ({})));
  if (!parsed.success || !firstName(parsed.data.name)) return Response.json({ error: "Check the fields: every category needs a name." }, { status: 400 });
  const b = parsed.data;
  if (b.coverImage && !(b.coverAlt ?? "").trim()) return Response.json({ error: "Add alt text for the cover image." }, { status: 400 });
  const db = await getDb();
  const slug = await freeSlug(slugify(b.slug || firstName(b.name)).slice(0, 60), b.id);
  const r = await db.categories.updateOne({ _id: b.id }, { $set: {
    slug, name: fill(b.name), description: b.description ?? { en: "", nl: "", fr: "" }, icon: b.icon && CATEGORY_ICONS[b.icon] ? b.icon : "folder",
    color: b.color ?? "#4E6B44", coverImage: b.coverImage ?? null, coverAlt: b.coverAlt ?? null, updatedAt: new Date(),
  } });
  if (!r.matchedCount) return Response.json({ error: "Category not found." }, { status: 404 });
  await logActivity(user.id, "updated category", b.id, b.name.en);
  return Response.json({ ok: true, slug });
});

/** Reorder (admin): ids in their new order. */
export const PUT = guard(async (req: Request) => {
  await requireAdmin();
  const parsed = z.object({ ids: z.array(z.string()).max(500) }).safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Invalid order." }, { status: 400 });
  const db = await getDb();
  await db.categories.bulkWrite(parsed.data.ids.map((id, order) => ({ updateOne: { filter: { _id: id }, update: { $set: { order } } } })));
  return Response.json({ ok: true });
});

/** Delete (admin). Posts move to `moveTo` (another category) or become uncategorised. */
export const DELETE = guard(async (req: Request) => {
  const user = await requireAdmin();
  const parsed = z.object({ id: z.string(), moveTo: z.string().nullable().optional() }).safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });
  const { id, moveTo } = parsed.data;
  if (moveTo === id) return Response.json({ error: "Choose a different category." }, { status: 400 });
  const db = await getDb();
  const cat = await db.categories.findOne({ _id: id });
  if (!cat) return Response.json({ error: "Category not found." }, { status: 404 });
  if (moveTo && !(await db.categories.findOne({ _id: moveTo }, { projection: { _id: 1 } }))) return Response.json({ error: "Target category not found." }, { status: 404 });
  const moved = await db.posts.updateMany({ categoryId: id }, { $set: { categoryId: moveTo ?? null } });
  await db.categories.deleteOne({ _id: id });
  await logActivity(user.id, "deleted category", id, cat.name.en);
  return Response.json({ ok: true, moved: moved.modifiedCount });
});
