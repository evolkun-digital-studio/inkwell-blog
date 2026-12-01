import type { DB } from "./index";
import type { PageKey } from "./schema";
import { DEFAULT_PAGES } from "./page-defaults";

const slugify = (input: string) =>
  input.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "general";

/**
 * One-time migration: posts used to store a free-text `category` string.
 * Creates one category document per distinct string (grouped by slug, so "AI" and "ai" merge),
 * links every post through `categoryId` while preserving the legacy field for rollback compatibility.
 * Safe to run more than once: it only touches posts that still have the old field.
 */
export async function migrateCategories(c: DB) {
  type Legacy = { _id: string; category?: string | null; categoryId?: string | null };
  const posts = c.db.collection<Legacy>("posts");
  const legacy = await posts.find({ category: { $exists: true } }, { projection: { category: 1, categoryId: 1 } }).toArray();
  if (!legacy.length) {
    // brand-new posts written before the field existed
    await posts.updateMany({ categoryId: { $exists: false } }, { $set: { categoryId: null } });
    return { created: 0, linked: 0 };
  }

  const existing = await c.categories.find({}, { projection: { slug: 1, order: 1 } }).toArray();
  const bySlug = new Map(existing.map((x) => [x.slug, x._id]));
  let order = existing.reduce((n, x) => Math.max(n, x.order + 1), 0);
  let created = 0, linked = 0;
  const now = new Date();

  for (const p of legacy) {
    const name = (p.category ?? "").trim();
    let categoryId: string | null = p.categoryId ?? null;
    if (name && !categoryId) {
      const slug = slugify(name);
      categoryId = bySlug.get(slug) ?? null;
      if (!categoryId) {
        categoryId = crypto.randomUUID();
        await c.categories.insertOne({
          _id: categoryId, slug, name: { en: name, nl: name, fr: name }, description: { en: "", nl: "", fr: "" },
          icon: "folder", color: "#4E6B44", coverImage: null, coverAlt: null, order: order++, createdAt: now, updatedAt: now,
        });
        bySlug.set(slug, categoryId);
        created++;
      }
      linked++;
    }
    await posts.updateOne({ _id: p._id }, { $set: { categoryId } });
  }
  return { created, linked };
}

/** Makes sure the four editable pages exist (default text per language). Never overwrites edits. */
export async function ensurePages(c: DB) {
  for (const key of Object.keys(DEFAULT_PAGES) as PageKey[]) {
    await c.pages.updateOne({ _id: key }, { $setOnInsert: { ...DEFAULT_PAGES[key], updatedAt: new Date(), updatedBy: null } }, { upsert: true });
  }
}
