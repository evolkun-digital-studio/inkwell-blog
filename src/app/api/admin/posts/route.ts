import { z } from "zod";
import { getDb, isDuplicate, newId, toApp } from "@/db";
import type { Post } from "@/db/schema";
import { guard, isAdmin, logActivity, requireStaff } from "@/lib/auth";
import { checkPlagiarism } from "@/lib/plagiarism";
import { getSettings } from "@/lib/settings";
import { imagesWithoutAlt } from "@/lib/seo-score";
import { slugify, stripHtml, wordCount } from "@/lib/utils";
import { sanitizeRichHtml } from "@/lib/sanitize-html";
import { DEFAULT_AUTHOR_NAME } from "@/lib/author-name";
import { articleMetadataFields } from "@/lib/seo";

const Body = z.object({
  id: z.string().optional(),
  action: z.enum(["autosave", "draft", "publish", "schedule", "unpublish"]),
  title: z.string().max(300),
  subtitle: z.string().max(600).optional().nullable(),
  content: z.string().max(800000),
  coverImage: z.string().max(2000).optional().nullable(),
  coverAlt: z.string().max(300).optional().nullable(),
  coverCredit: z.string().max(800).optional().nullable(),
  locale: z.enum(["en", "nl", "fr", "ar", "pt"]),
  translationGroupId: z.string().max(100).optional().nullable(),
  contentType: z.string().max(40).default("journal"),
  categoryId: z.string().max(100).optional().nullable(),
  tags: z.array(z.string().max(40)).max(20).default([]),
  byline: z.string().max(100).optional().nullable(),
  isFeatured: z.boolean().optional(),
  isStaffPick: z.boolean().optional(),
  metaTitle: z.string().max(200).optional().nullable(),
  metaDescription: z.string().max(400).optional().nullable(),
  focusKeyword: z.string().max(100).optional().nullable(),
  slug: z.string().max(120).optional().nullable(),
  publicationId: z.string().optional().nullable(),
  publishedAt: z.string().optional().nullable(), // display date override
  scheduledAt: z.string().optional().nullable(),
  skipPlagiarism: z.boolean().optional(),
  skipAlt: z.boolean().optional(),
});

async function uniqueSlug(base: string, locale: string, excludeId?: string) {
  const db = await getDb();
  let slug = base, i = 2;
  while (await db.posts.findOne({ slug, locale, ...(excludeId ? { _id: { $ne: excludeId } } : {}) }, { projection: { _id: 1 } })) slug = `${base}-${i++}`;
  return slug;
}

export const POST = guard(async (req: Request) => {
  const user = await requireStaff();
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Invalid article data." }, { status: 400 });
  const b = parsed.data;
  const content = sanitizeRichHtml(b.content);
  const coverCredit = b.coverCredit ? sanitizeRichHtml(b.coverCredit) : null;
  const db = await getDb();

  let existing: Post | undefined;
  if (b.id) {
    existing = (toApp(await db.posts.findOne({ _id: b.id })) as Post | null) ?? undefined;
    if (!existing) return Response.json({ error: "Article not found." }, { status: 404 });
  }

  const going = b.action === "publish" || b.action === "schedule";
  if (going && !b.title.trim()) return Response.json({ error: "A title is required." }, { status: 400 });

  // Every image needs alt text before it goes live (admins may override with skipAlt).
  if (going && !(b.skipAlt && isAdmin(user))) {
    const cover = !!b.coverImage && !(b.coverAlt ?? "").trim();
    const images = imagesWithoutAlt(content);
    if (cover || images) return Response.json({ error: "alt", cover, images }, { status: 422 });
  }
  const categoryId = b.categoryId && (await db.categories.findOne({ _id: b.categoryId }, { projection: { _id: 1 } })) ? b.categoryId : null;

  // Authoritative originality check before anything goes live (admins may override with skipPlagiarism).
  let report: Awaited<ReturnType<typeof checkPlagiarism>> | null = null;
  if (going && !(b.skipPlagiarism && isAdmin(user))) {
    report = await checkPlagiarism(content, b.locale, b.id);
    const { plagiarismMin } = await getSettings();
    if (report.words >= 30 && report.score < plagiarismMin) {
      return Response.json({ error: "originality", score: report.score, threshold: plagiarismMin, matches: report.matches }, { status: 422 });
    }
  }

  const slug = await uniqueSlug(slugify(b.slug || b.title || "untitled"), b.locale, b.id);
  const title = b.title.trim() || "Untitled article";
  const subtitle = b.subtitle?.trim() || null;
  const metadata = articleMetadataFields({ title, subtitle, content, metaTitle: b.metaTitle, metaDescription: b.metaDescription });
  const values = {
    title,
    subtitle,
    slug,
    content,
    coverImage: b.coverImage || null,
    coverAlt: b.coverAlt || null,
    coverCredit,
    locale: b.locale,
    translationGroupId: b.translationGroupId || null,
    contentType: b.contentType,
    categoryId,
    tags: b.tags.join(","),
    byline: b.byline?.trim() || DEFAULT_AUTHOR_NAME,
    ...(b.isFeatured !== undefined ? { isFeatured: b.isFeatured } : {}),
    ...(b.isStaffPick !== undefined ? { isStaffPick: b.isStaffPick } : {}),
    metaTitle: metadata.title,
    metaDescription: metadata.description,
    focusKeyword: b.focusKeyword || null,
    publicationId: b.publicationId || null,
    readingTime: Math.max(1, Math.round(wordCount(content) / 220)),
    updatedAt: new Date(),
    ...(report ? { originalityScore: report.score } : {}),
    ...(b.action === "publish"
      ? { status: "published", scheduledAt: null, publishedAt: b.publishedAt ? new Date(b.publishedAt) : existing?.publishedAt ?? new Date() }
      : {}),
    ...(b.action === "schedule" ? { status: "scheduled", scheduledAt: b.scheduledAt ? new Date(b.scheduledAt) : new Date() } : {}),
    ...(b.action === "unpublish" ? { status: "unpublished" } : {}),
    ...(b.action !== "publish" && b.publishedAt ? { publishedAt: new Date(b.publishedAt) } : {}),
  };

  let id = b.id;
  if (id) {
    await db.posts.updateOne({ _id: id }, { $set: values });
  } else {
    const fresh = () => ({
      _id: newId(), ...values, status: (values as { status?: string }).status ?? "draft", authorId: user.id,
      isFeatured: values.isFeatured ?? false, isStaffPick: values.isStaffPick ?? false, originalityScore: report?.score ?? null,
      views: 0, likes: 0, publishedAt: (values as { publishedAt?: Date | null }).publishedAt ?? null,
      scheduledAt: (values as { scheduledAt?: Date | null }).scheduledAt ?? null, deletedAt: null, createdAt: new Date(),
    });
    try { const d = fresh(); await db.posts.insertOne(d); id = d._id; } catch (e) {
      if (!isDuplicate(e)) throw e;
      values.slug = `${slug}-${crypto.randomUUID().slice(0, 4)}`;
      const d = fresh(); await db.posts.insertOne(d); id = d._id;
    }
  }

  // Revisions: on every manual save/publish, and at most every 10 minutes for autosaves.
  const last = await db.revisions.findOne({ postId: id! }, { sort: { createdAt: -1 }, projection: { createdAt: 1, content: 1 } });
  const changed = !last || last.content !== content;
  const stale = !last || Date.now() - last.createdAt.getTime() > 10 * 60000;
  if (changed && (b.action !== "autosave" || stale)) {
    await db.revisions.insertOne({
      _id: newId(), postId: id!, title: values.title, subtitle: values.subtitle, content, userId: user.id, createdAt: new Date(),
      note: { autosave: "Autosave", draft: "Saved draft", publish: "Published", schedule: "Scheduled", unpublish: "Unpublished" }[b.action],
    });
  }
  if (report) await db.plagiarismReports.insertOne({ _id: newId(), score: report.score, matches: JSON.stringify(report.matches), provider: report.provider, postId: id!, createdAt: new Date() });
  if (b.action !== "autosave") {
    const verb = { draft: "saved draft", publish: existing?.status === "published" ? "updated" : "published", schedule: "scheduled", unpublish: "unpublished" }[b.action];
    await logActivity(user.id, verb, id, values.title);
  } else if (!b.id) {
    await logActivity(user.id, "created", id, values.title);
  }

  const author = existing ? (await db.users.findOne({ _id: existing.authorId }, { projection: { username: 1 } }))?.username : user.username;
  return Response.json({
    id, slug: values.slug, url: `/${b.locale}/@${author}/${values.slug}`,
    status: (values as { status?: string }).status ?? existing?.status ?? "draft",
    originalityScore: report?.score ?? null, excerpt: stripHtml(content).slice(0, 80),
  });
});
