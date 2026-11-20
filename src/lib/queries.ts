import "server-only";
import type { Filter } from "mongodb";
import { escapeRegex, getDb, toApp, type DB } from "@/db";
import type { Category, Doc, PageKey, Post, Publication, SitePage, User } from "@/db/schema";
import { pick } from "./localized";

export { pick };

export type FeedPost = {
  id: string; title: string; subtitle: string | null; slug: string; coverImage: string | null; coverAlt: string | null; locale: string;
  readingTime: number; likes: number; publishedAt: Date | null; tags: string; contentType: string;
  authorName: string; authorUsername: string; pubName: string | null; pubSlug: string | null; pubColor: string | null;
  categoryName: string | null; categorySlug: string | null;
  commentCount: number; liked: boolean;
};

/** Content types listed on /blog (everything except newsroom items, which live on /news). */
export const BLOG_TYPES = ["journal", "guide", "case-study"];
export const NEWS_TYPES = ["newsroom"];

/** FeedPost after JSON serialisation (API responses / client components). */
export type FeedPostJSON = Omit<FeedPost, "publishedAt"> & { publishedAt: string | null };

export const FEED_PAGE = 10;

type PostDoc = Doc<Post>;
const LIVE = { status: "published", deletedAt: null } as const;

/** Adds author, publication, approved-comment counts and the visitor's like state to posts (app-side join). */
async function hydrate(db: DB, posts: PostDoc[], visitorId?: string | null): Promise<FeedPost[]> {
  if (!posts.length) return [];
  const ids = posts.map((p) => p._id);
  const catIds = [...new Set(posts.map((p) => p.categoryId).filter(Boolean) as string[])];
  const [users, pubs, counts, liked, cats] = await Promise.all([
    db.users.find({ _id: { $in: [...new Set(posts.map((p) => p.authorId))] } }, { projection: { name: 1, username: 1 } }).toArray(),
    db.publications.find({ _id: { $in: [...new Set(posts.map((p) => p.publicationId).filter(Boolean) as string[])] } }).toArray(),
    db.comments.aggregate<{ _id: string; n: number }>([{ $match: { postId: { $in: ids }, status: "approved" } }, { $group: { _id: "$postId", n: { $sum: 1 } } }]).toArray(),
    visitorId ? db.likes.find({ visitorId, postId: { $in: ids } }, { projection: { postId: 1 } }).toArray() : Promise.resolve([]),
    catIds.length ? db.categories.find({ _id: { $in: catIds } }, { projection: { name: 1, slug: 1 } }).toArray() : Promise.resolve([]),
  ]);
  const cm = new Map(cats.map((x) => [x._id, x]));
  const likedSet = new Set(liked.map((l) => l.postId));
  const u = new Map(users.map((x) => [x._id, x]));
  const pb = new Map(pubs.map((x) => [x._id, x]));
  const c = new Map(counts.map((x) => [x._id, x.n]));
  return posts.map((p) => {
    const a = u.get(p.authorId);
    const pub = p.publicationId ? pb.get(p.publicationId) : undefined;
    const cat = p.categoryId ? cm.get(p.categoryId) : undefined;
    return {
      id: p._id, title: p.title, subtitle: p.subtitle, slug: p.slug, coverImage: p.coverImage, coverAlt: p.coverAlt ?? null, locale: p.locale,
      readingTime: p.readingTime, likes: p.likes, publishedAt: p.publishedAt, tags: p.tags, contentType: p.contentType,
      categoryName: cat ? pick(cat.name, p.locale) : null, categorySlug: cat?.slug ?? null,
      authorName: p.byline || a?.name || "Unknown", authorUsername: a?.username ?? "",
      pubName: pub?.name ?? null, pubSlug: pub?.slug ?? null, pubColor: pub?.color ?? null, commentCount: c.get(p._id) ?? 0,
      liked: likedSet.has(p._id),
    };
  });
}

const listProjection = { content: 0 } as const;

/** Publishes scheduled posts whose time has come. Also call from a cron in production. */
export async function publishDuePosts() {
  const db = await getDb();
  const due = await db.posts.find({ status: "scheduled", deletedAt: null, scheduledAt: { $lte: new Date() } }, { projection: { scheduledAt: 1 } }).toArray();
  for (const p of due) await db.posts.updateOne({ _id: p._id }, { $set: { status: "published", publishedAt: p.scheduledAt } });
}

type FeedOpts = { q?: string; cursor?: string | null; limit?: number; visitorId?: string | null };

/** Cursor = "<publishedAt ms>_<id>" of the last post on the previous page. */
const encodeCursor = (p: { publishedAt: Date | null; _id: string }) => `${p.publishedAt?.getTime() ?? 0}_${p._id}`;

export async function getFeed(locale: string, tab: string, opts: FeedOpts = {}): Promise<{ posts: FeedPost[]; nextCursor: string | null }> {
  const db = await getDb();
  await publishDuePosts();
  const limit = Math.min(opts.limit ?? FEED_PAGE, 50);
  const and: Filter<PostDoc>[] = [{ ...LIVE, locale }];
  if (tab === "featured") and.push({ isFeatured: true });
  if (opts.q) {
    const rx = { $regex: escapeRegex(opts.q), $options: "i" };
    const authors = await db.users.find({ name: rx }, { projection: { _id: 1 } }).toArray();
    and.push({ $or: [{ title: rx }, { subtitle: rx }, { tags: rx }, { byline: rx }, ...(authors.length ? [{ authorId: { $in: authors.map((a) => a._id) } }] : [])] });
  }
  if (opts.cursor) {
    const [ms, id] = opts.cursor.split("_");
    const at = new Date(Number(ms));
    if (id && !Number.isNaN(at.getTime())) and.push({ $or: [{ publishedAt: { $lt: at } }, { publishedAt: at, _id: { $lt: id } }] });
  }
  const rows = await db.posts.find({ $and: and }, { projection: listProjection }).sort({ publishedAt: -1, _id: -1 }).limit(limit + 1).toArray() as PostDoc[];
  const page = rows.slice(0, limit);
  return { posts: await hydrate(db, page, opts.visitorId), nextCursor: rows.length > limit ? encodeCursor(page[page.length - 1]) : null };
}

/** Published posts by id (any language), in the order given — used by the Saved page. */
export async function getPostsByIds(ids: string[], visitorId?: string | null) {
  if (!ids.length) return [];
  const db = await getDb();
  const rows = await db.posts.find({ ...LIVE, _id: { $in: ids } }, { projection: listProjection }).toArray() as PostDoc[];
  const order = new Map(ids.map((id, i) => [id, i]));
  rows.sort((a, b) => (order.get(a._id) ?? 0) - (order.get(b._id) ?? 0));
  return hydrate(db, rows, visitorId);
}

export async function getStaffPicks(locale: string) {
  const db = await getDb();
  return hydrate(db, await db.posts.find({ ...LIVE, locale, isStaffPick: true }, { projection: listProjection }).sort({ publishedAt: -1 }).limit(3).toArray() as PostDoc[]);
}

export async function getTrending(locale: string) {
  const db = await getDb();
  return hydrate(db, await db.posts.find({ ...LIVE, locale }, { projection: listProjection }).sort({ likes: -1 }).limit(4).toArray() as PostDoc[]);
}

export async function getTopics(locale: string) {
  const db = await getDb();
  const rows = await db.posts.find({ ...LIVE, locale }, { projection: { tags: 1 } }).toArray();
  const counts = new Map<string, number>();
  rows.forEach((r) => r.tags.split(",").map((t) => t.trim()).filter(Boolean).forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1)));
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t]) => t);
}

export async function getUserByUsername(username: string) {
  const db = await getDb();
  return toApp(await db.users.findOne({ username })) as User | null;
}

export async function getPost(username: string, slug: string, locale: string) {
  const db = await getDb();
  const author = await db.users.findOne({ username });
  if (!author) return null;
  const post = await db.posts.findOne({ authorId: author._id, slug, locale, deletedAt: null });
  if (!post) return null;
  const [pub, cat] = await Promise.all([
    post.publicationId ? db.publications.findOne({ _id: post.publicationId }) : null,
    post.categoryId ? db.categories.findOne({ _id: post.categoryId }) : null,
  ]);
  return {
    post: toApp(post) as Post, author: toApp(author) as User, pub: toApp(pub) as Publication | null,
    category: cat ? { id: cat._id, slug: cat.slug, name: pick(cat.name, locale), icon: cat.icon } : null,
  };
}

export async function getTranslations(groupId: string | null, excludeId: string) {
  if (!groupId) return [];
  const db = await getDb();
  const posts = await db.posts.find({ ...LIVE, translationGroupId: groupId, _id: { $ne: excludeId } }, { projection: { locale: 1, slug: 1, authorId: 1 } }).toArray();
  const users = new Map((await db.users.find({ _id: { $in: posts.map((p) => p.authorId) } }, { projection: { username: 1 } }).toArray()).map((u) => [u._id, u.username]));
  return posts.map((p) => ({ locale: p.locale, slug: p.slug, username: users.get(p.authorId) ?? "" }));
}

export async function getComments(postId: string) {
  const db = await getDb();
  const rows = await db.comments.find({ postId, status: "approved" }).sort({ createdAt: -1 }).limit(200).toArray();
  return rows.map((r) => ({ id: r._id, body: r.body, createdAt: r.createdAt, name: r.name }));
}

export async function getMoreFromAuthor(authorId: string, locale: string, excludeId: string, visitorId?: string | null) {
  const db = await getDb();
  return hydrate(db, await db.posts.find({ ...LIVE, authorId, locale, _id: { $ne: excludeId } }, { projection: listProjection }).sort({ publishedAt: -1 }).limit(4).toArray() as PostDoc[], visitorId);
}

export async function getAuthorPosts(authorId: string, locale: string, visitorId?: string | null) {
  const db = await getDb();
  return hydrate(db, await db.posts.find({ ...LIVE, authorId, locale }, { projection: listProjection }).sort({ publishedAt: -1 }).toArray() as PostDoc[], visitorId);
}

export async function isLiked(visitorId: string | null, postId: string) {
  if (!visitorId) return false;
  const db = await getDb();
  return !!(await db.likes.findOne({ visitorId, postId }));
}

export async function getTopHighlight(postId: string) {
  const db = await getDb();
  const [top] = await db.highlights.aggregate<{ _id: string; n: number }>([
    { $match: { postId } }, { $group: { _id: "$text", n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 1 },
  ]).toArray();
  return top ? { text: top._id, n: top.n } : null;
}

export async function getPublications() {
  const db = await getDb();
  return (await db.publications.find().toArray()).map((p) => toApp(p) as Publication);
}

export async function getAllPublishedForSitemap() {
  const db = await getDb();
  await publishDuePosts();
  const posts = await db.posts.find(LIVE, { projection: { slug: 1, locale: 1, authorId: 1, updatedAt: 1, translationGroupId: 1 } }).toArray();
  const users = new Map((await db.users.find({ _id: { $in: [...new Set(posts.map((p) => p.authorId))] } }, { projection: { username: 1 } }).toArray()).map((u) => [u._id, u.username]));
  return posts.map((p) => ({ slug: p.slug, locale: p.locale, username: users.get(p.authorId) ?? "", updatedAt: p.updatedAt, group: p.translationGroupId }));
}

/* ------------------------------------------------------------------ */
/* Listing pages (blog, news, category)                                */
/* ------------------------------------------------------------------ */

export type ListOpts = {
  locale: string; contentTypes?: string[]; categoryId?: string | null; q?: string; page?: number; perPage?: number;
  visitorId?: string | null; excludeIds?: string[];
};
export type ListResult = { posts: FeedPost[]; total: number; page: number; pages: number; perPage: number };

/** Offset-paginated list of published posts, newest first. */
export async function listPosts(o: ListOpts): Promise<ListResult> {
  const db = await getDb();
  await publishDuePosts();
  const perPage = Math.min(Math.max(o.perPage ?? 12, 1), 50);
  const and: Filter<PostDoc>[] = [{ ...LIVE, locale: o.locale }];
  if (o.contentTypes?.length) and.push({ contentType: { $in: o.contentTypes } });
  if (o.categoryId) and.push({ categoryId: o.categoryId });
  if (o.excludeIds?.length) and.push({ _id: { $nin: o.excludeIds } });
  const q = o.q?.trim().slice(0, 100);
  if (q) {
    const rx = { $regex: escapeRegex(q), $options: "i" };
    and.push({ $or: [{ title: rx }, { subtitle: rx }, { tags: rx }, { byline: rx }] });
  }
  const filter = { $and: and };
  const total = await db.posts.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Math.max(1, Math.floor(o.page ?? 1) || 1), pages);
  const rows = await db.posts.find(filter, { projection: listProjection }).sort({ publishedAt: -1, _id: -1 })
    .skip((page - 1) * perPage).limit(perPage).toArray() as PostDoc[];
  return { posts: await hydrate(db, rows, o.visitorId), total, page, pages, perPage };
}

/** Everything the home page needs, in one round of queries. */
export async function getHomeData(locale: string, visitorId?: string | null) {
  const db = await getDb();
  await publishDuePosts();
  const base = { ...LIVE, locale };
  const [featuredDoc, news, blog, categories] = await Promise.all([
    db.posts.findOne({ ...base, isFeatured: true, coverImage: { $ne: null } }, { projection: listProjection, sort: { publishedAt: -1 } })
      .then((d) => d ?? db.posts.findOne({ ...base, coverImage: { $ne: null } }, { projection: listProjection, sort: { publishedAt: -1 } })),
    db.posts.find({ ...base, contentType: { $in: NEWS_TYPES } }, { projection: listProjection }).sort({ publishedAt: -1 }).limit(4).toArray(),
    db.posts.find({ ...base, contentType: { $in: BLOG_TYPES } }, { projection: listProjection }).sort({ publishedAt: -1 }).limit(6).toArray(),
    getCategories(locale),
  ]);
  // the news strip falls back to the latest stories of any kind, so the section is never empty on a young site
  const newsDocs = news.length ? news : await db.posts.find(base, { projection: listProjection }).sort({ publishedAt: -1 }).limit(4).toArray();
  const [hero, newsList, blogList] = await Promise.all([
    featuredDoc ? hydrate(db, [featuredDoc as PostDoc], visitorId).then((x) => x[0] ?? null) : null,
    hydrate(db, newsDocs as PostDoc[], visitorId),
    hydrate(db, blog as PostDoc[], visitorId),
  ]);
  return { hero, news: newsList, blog: blogList, categories };
}

/** Raw HTML of a few posts (for outlines / video detection on listing pages). */
export async function getPostContents(ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const db = await getDb();
  const rows = await db.posts.find({ _id: { $in: ids } }, { projection: { content: 1 } }).toArray();
  return new Map(rows.map((r) => [r._id, r.content ?? ""]));
}

/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */

export type CategoryView = {
  id: string; slug: string; name: string; description: string; icon: string; color: string;
  coverImage: string | null; coverAlt: string | null; count: number;
};

const toView = (c: Doc<Category>, locale: string, count: number): CategoryView => ({
  id: c._id, slug: c.slug, name: pick(c.name, locale), description: pick(c.description, locale), icon: c.icon, color: c.color,
  coverImage: c.coverImage, coverAlt: c.coverAlt, count,
});

/** All categories in admin order, with the number of published posts in this language. */
export async function getCategories(locale: string): Promise<CategoryView[]> {
  const db = await getDb();
  const [cats, counts] = await Promise.all([
    db.categories.find().sort({ order: 1, _id: 1 }).toArray(),
    db.posts.aggregate<{ _id: string; n: number }>([
      { $match: { ...LIVE, locale, categoryId: { $ne: null } } }, { $group: { _id: "$categoryId", n: { $sum: 1 } } },
    ]).toArray(),
  ]);
  const n = new Map(counts.map((c) => [c._id, c.n]));
  return cats.map((c) => toView(c, locale, n.get(c._id) ?? 0));
}

export async function getCategoryBySlug(slug: string, locale: string) {
  const db = await getDb();
  const c = await db.categories.findOne({ slug });
  if (!c) return null;
  const count = await db.posts.countDocuments({ ...LIVE, locale, categoryId: c._id });
  return { ...toView(c, locale, count), updatedAt: c.updatedAt };
}

/** Same category first, then the newest stories, never the post itself. */
export async function getRelatedPosts(post: Pick<Post, "id" | "categoryId" | "locale">, visitorId?: string | null, limit = 3) {
  const db = await getDb();
  const base = { ...LIVE, locale: post.locale };
  const same = post.categoryId
    ? await db.posts.find({ ...base, categoryId: post.categoryId, _id: { $ne: post.id } }, { projection: listProjection }).sort({ publishedAt: -1 }).limit(limit).toArray()
    : [];
  const rest = same.length < limit
    ? await db.posts.find({ ...base, _id: { $nin: [post.id, ...same.map((x) => x._id)] } }, { projection: listProjection }).sort({ publishedAt: -1 }).limit(limit - same.length).toArray()
    : [];
  return hydrate(db, [...same, ...rest] as PostDoc[], visitorId);
}

/* ------------------------------------------------------------------ */
/* Pages, writers, sitemaps                                            */
/* ------------------------------------------------------------------ */

export async function getPage(key: PageKey): Promise<SitePage | null> {
  const db = await getDb();
  return toApp(await db.pages.findOne({ _id: key })) as SitePage | null;
}

/** Staff members with a bio — shown as the team on /about. */
export async function getWriters() {
  const db = await getDb();
  const users = await db.users.find({ role: { $in: ["admin", "subadmin"] }, bio: { $nin: [null, ""] } }, { projection: { name: 1, username: 1, bio: 1, avatar: 1 } }).sort({ name: 1 }).toArray();
  const counts = new Map((await db.posts.aggregate<{ _id: string; n: number }>([
    { $match: { ...LIVE, authorId: { $in: users.map((u) => u._id) } } }, { $group: { _id: "$authorId", n: { $sum: 1 } } },
  ]).toArray()).map((c) => [c._id, c.n]));
  return users.map((u) => ({ id: u._id, name: u.name, username: u.username, bio: u.bio ?? "", avatar: u.avatar, posts: counts.get(u._id) ?? 0 }));
}

export async function getCategoriesForSitemap() {
  const db = await getDb();
  return (await db.categories.find({}, { projection: { slug: 1, updatedAt: 1 } }).toArray()).map((c) => ({ slug: c.slug, updatedAt: c.updatedAt }));
}

export async function getPagesForSitemap() {
  const db = await getDb();
  return (await db.pages.find({}, { projection: { updatedAt: 1 } }).toArray()).map((p) => ({ key: p._id, updatedAt: p.updatedAt }));
}

/** Articles published in the last 48 hours (Google News sitemap). */
export async function getRecentForNewsSitemap(hours = 48) {
  const db = await getDb();
  await publishDuePosts();
  const since = new Date(Date.now() - hours * 3600_000);
  const posts = await db.posts.find({ ...LIVE, publishedAt: { $gte: since, $lte: new Date() } }, { projection: { slug: 1, locale: 1, authorId: 1, title: 1, publishedAt: 1 } })
    .sort({ publishedAt: -1 }).limit(1000).toArray();
  const users = new Map((await db.users.find({ _id: { $in: [...new Set(posts.map((p) => p.authorId))] } }, { projection: { username: 1 } }).toArray()).map((u) => [u._id, u.username]));
  return posts.map((p) => ({ slug: p.slug, locale: p.locale, username: users.get(p.authorId) ?? "", title: p.title, publishedAt: p.publishedAt! }));
}
