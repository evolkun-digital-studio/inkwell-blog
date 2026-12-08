import "server-only";
import type { Filter } from "mongodb";
import { escapeRegex, getDb, toApp, type DB } from "@/db";
import type { Category, Doc, PageKey, Post, Publication, SitePage, User } from "@/db/schema";
import { pick } from "./localized";
import type { CategorySidebarConfig } from "./category-sidebar";
import { sanitizeRichHtml } from "./sanitize-html";
import { resolveAuthorName } from "./author-name";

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
const CANONICAL_LOCALE = "en";
const contentLocale = (_locale: string) => CANONICAL_LOCALE;
const requestedLocale = (locale: string) => locale === "ar" || locale === "pt" ? CANONICAL_LOCALE : locale;
const LIVE = { status: "published", deletedAt: null } as const;

/** Keep shared article data from English while replacing only translated fields. */
function mergeLocalizedPost(canonical: PostDoc, translation?: PostDoc): PostDoc {
  if (!translation || translation._id === canonical._id) return canonical;
  return {
    ...canonical,
    ...translation,
    _id: translation._id,
    coverImage: canonical.coverImage,
    coverAlt: canonical.coverAlt,
    coverCredit: canonical.coverCredit,
    categoryId: canonical.categoryId,
    contentType: canonical.contentType,
    authorId: canonical.authorId,
    publicationId: canonical.publicationId,
    publishedAt: canonical.publishedAt,
    scheduledAt: canonical.scheduledAt,
    isFeatured: canonical.isFeatured,
    isStaffPick: canonical.isStaffPick,
    translationGroupId: canonical.translationGroupId,
  };
}

/** Localize a canonical English result without changing selection, order, or shared media. */
async function localizePosts(db: DB, posts: PostDoc[], locale: string): Promise<PostDoc[]> {
  const target = requestedLocale(locale);
  if (target === CANONICAL_LOCALE || !posts.length) return posts;
  const groups = [...new Set(posts.map((post) => post.translationGroupId).filter(Boolean) as string[])];
  if (!groups.length) return posts;
  const translations = await db.posts.find({ ...LIVE, locale: target, translationGroupId: { $in: groups } }, { projection: { content: 0 } }).toArray() as PostDoc[];
  const byGroup = new Map(translations.map((post) => [post.translationGroupId, post]));
  return posts.map((post) => {
    const translation = byGroup.get(post.translationGroupId ?? "");
    return translation ? mergeLocalizedPost(post, translation) : { ...post, locale: target };
  });
}

async function matchingTranslationGroups(db: DB, locale: string, query: string): Promise<string[]> {
  const target = requestedLocale(locale);
  if (target === CANONICAL_LOCALE) return [];
  const rx = { $regex: escapeRegex(query), $options: "i" };
  const rows = await db.posts.find({ ...LIVE, locale: target, $or: [{ title: rx }, { subtitle: rx }, { tags: rx }, { byline: rx }] }, { projection: { translationGroupId: 1 } }).toArray();
  return [...new Set(rows.map((row) => row.translationGroupId).filter(Boolean) as string[])];
}

/** Resolve global homepage selections to the matching post in the requested language. */
async function localizedSelectionIds(db: DB, ids: string[], locale: string): Promise<string[]> {
  if (!ids.length) return [];
  const selected = await db.posts.find({ _id: { $in: ids } }, { projection: { _id: 1, translationGroupId: 1 } }).toArray();
  const byId = new Map(selected.map((post) => [post._id, post]));
  const groups = [...new Set(selected.map((post) => post.translationGroupId).filter(Boolean) as string[])];
  if (!groups.length && locale === "en") return ids;
  const localized = await db.posts.find({
    ...LIVE,
    locale,
    $or: [{ _id: { $in: ids } }, ...(groups.length ? [{ translationGroupId: { $in: groups } }] : [])],
  }, { projection: { _id: 1, translationGroupId: 1 } }).toArray();
  const byGroup = new Map(localized.filter((post) => post.translationGroupId).map((post) => [post.translationGroupId, post._id]));
  const localizedIds = new Map(localized.map((post) => [post._id, post._id]));
  return ids.map((id) => localizedIds.get(id) ?? byGroup.get(byId.get(id)?.translationGroupId ?? "")).filter((id): id is string => !!id);
}

/** FeedPost after JSON serialisation (API responses / client components). */
export type FeedPostJSON = Omit<FeedPost, "publishedAt"> & { publishedAt: string | null };

export const FEED_PAGE = 10;

type PostDoc = Doc<Post>;
/** Adds author, publication, visible-comment counts and the visitor's like state to posts (app-side join). */
async function hydrate(db: DB, posts: PostDoc[], visitorId?: string | null): Promise<FeedPost[]> {
  if (!posts.length) return [];
  const ids = posts.map((p) => p._id);
  const catIds = [...new Set(posts.map((p) => p.categoryId).filter(Boolean) as string[])];
  const [users, pubs, counts, liked, cats] = await Promise.all([
    db.users.find({ _id: { $in: [...new Set(posts.map((p) => p.authorId))] } }, { projection: { name: 1, username: 1 } }).toArray(),
    db.publications.find({ _id: { $in: [...new Set(posts.map((p) => p.publicationId).filter(Boolean) as string[])] } }).toArray(),
    db.comments.aggregate<{ _id: string; n: number }>([{ $match: { postId: { $in: ids }, status: "visible" } }, { $group: { _id: "$postId", n: { $sum: 1 } } }]).toArray(),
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
      authorName: resolveAuthorName(p.byline, a), authorUsername: a?.username ?? "",
      pubName: pub?.name ?? null, pubSlug: pub?.slug ?? null, pubColor: pub?.color ?? null, commentCount: c.get(p._id) ?? 0,
      liked: likedSet.has(p._id),
    };
  });
}

const listProjection = { content: 0 } as const;

type FeedOpts = { q?: string; cursor?: string | null; limit?: number; visitorId?: string | null };

/** Cursor = "<publishedAt ms>_<id>" of the last post on the previous page. */
const encodeCursor = (p: { publishedAt: Date | null; _id: string }) => `${p.publishedAt?.getTime() ?? 0}_${p._id}`;

export async function getFeed(locale: string, tab: string, opts: FeedOpts = {}): Promise<{ posts: FeedPost[]; nextCursor: string | null }> {
  const db = await getDb();
  const limit = Math.min(opts.limit ?? FEED_PAGE, 50);
  const and: Filter<PostDoc>[] = [{ ...LIVE, locale: contentLocale(locale) }];
  if (tab === "featured") and.push({ isFeatured: true });
  if (opts.q) {
    const rx = { $regex: escapeRegex(opts.q), $options: "i" };
    const authors = await db.users.find({ name: rx }, { projection: { _id: 1 } }).toArray();
    const groups = await matchingTranslationGroups(db, locale, opts.q);
    and.push({ $or: [{ title: rx }, { subtitle: rx }, { tags: rx }, { byline: rx }, ...(authors.length ? [{ authorId: { $in: authors.map((a) => a._id) } }] : []), ...(groups.length ? [{ translationGroupId: { $in: groups } }] : [])] });
  }
  if (opts.cursor) {
    const [ms, id] = opts.cursor.split("_");
    const at = new Date(Number(ms));
    if (id && !Number.isNaN(at.getTime())) and.push({ $or: [{ publishedAt: { $lt: at } }, { publishedAt: at, _id: { $lt: id } }] });
  }
  const rows = await db.posts.find({ $and: and }, { projection: listProjection }).sort({ publishedAt: -1, _id: -1 }).limit(limit + 1).toArray() as PostDoc[];
  const page = rows.slice(0, limit);
  return { posts: await hydrate(db, await localizePosts(db, page, locale), opts.visitorId), nextCursor: rows.length > limit ? encodeCursor(page[page.length - 1]) : null };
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
  const posts = await db.posts.find({ ...LIVE, locale: contentLocale(locale), isStaffPick: true }, { projection: listProjection }).sort({ publishedAt: -1 }).limit(3).toArray() as PostDoc[];
  return hydrate(db, await localizePosts(db, posts, locale));
}

export async function getTrending(locale: string) {
  const db = await getDb();
  const posts = await db.posts.find({ ...LIVE, locale: contentLocale(locale) }, { projection: listProjection }).sort({ likes: -1 }).limit(4).toArray() as PostDoc[];
  return hydrate(db, await localizePosts(db, posts, locale));
}

export async function getTopics(locale: string) {
  const db = await getDb();
  const rows = await db.posts.find({ ...LIVE, locale: contentLocale(locale) }, { projection: { tags: 1 } }).toArray();
  const counts = new Map<string, number>();
  rows.forEach((r) => r.tags.split(",").map((t) => t.trim()).filter(Boolean).forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1)));
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t]) => t);
}

export async function getUserByUsername(username: string) {
  const db = await getDb();
  return toApp(await db.users.findOne({ username })) as User | null;
}

async function resolvePost(db: DB, author: Doc<User>, source: PostDoc | null, locale: string) {
  if (!source) return null;
  const target = requestedLocale(locale);
  const translated = target === CANONICAL_LOCALE ? null : source?.translationGroupId
    ? await db.posts.findOne({ authorId: author._id, translationGroupId: source.translationGroupId, locale: target, ...LIVE })
    : null;
  const post = translated ?? source;
  if (!post) return null;
  const canonical = post.locale === CANONICAL_LOCALE ? post : post.translationGroupId
    ? await db.posts.findOne({ authorId: author._id, translationGroupId: post.translationGroupId, locale: CANONICAL_LOCALE, ...LIVE })
    : null;
  const displayPost = target === CANONICAL_LOCALE
    ? post as PostDoc
    : canonical
      ? mergeLocalizedPost(canonical as PostDoc, (translated ?? (post.locale !== CANONICAL_LOCALE ? post : undefined)) as PostDoc | undefined)
      : { ...post, locale: target } as PostDoc;
  const [pub, cat] = await Promise.all([
    displayPost.publicationId ? db.publications.findOne({ _id: displayPost.publicationId }) : null,
    displayPost.categoryId ? db.categories.findOne({ _id: displayPost.categoryId }) : null,
  ]);
  return {
    post: toApp(displayPost) as Post, author: toApp(author) as User, pub: toApp(pub) as Publication | null,
    category: cat ? { id: cat._id, slug: cat.slug, name: pick(cat.name, requestedLocale(locale)), icon: cat.icon } : null,
  };
}

/** Legacy author-based article lookup, retained for redirects from /@handle/slug. */
export async function getPost(username: string, slug: string, locale: string) {
  const db = await getDb();
  const author = await db.users.findOne({ username });
  if (!author) return null;
  return resolvePost(db, author, await db.posts.findOne({ authorId: author._id, slug, ...LIVE }), locale);
}

/** Canonical public article lookup for /blog/slug. */
export async function getPostBySlug(slug: string, locale: string) {
  const db = await getDb();
  const target = requestedLocale(locale);
  const source = await db.posts.findOne({ slug, locale: target, ...LIVE }) ?? await db.posts.findOne({ slug, ...LIVE });
  if (!source) return null;
  const author = await db.users.findOne({ _id: source.authorId });
  if (!author) return null;
  return resolvePost(db, author, source, locale);
}

export async function getTranslations(groupId: string | null, excludeId: string) {
  if (!groupId) return [];
  const db = await getDb();
  const posts = await db.posts.find({ ...LIVE, translationGroupId: groupId, _id: { $ne: excludeId } }, { projection: { locale: 1, slug: 1, authorId: 1 } }).toArray();
  const users = new Map((await db.users.find({ _id: { $in: posts.map((p) => p.authorId) } }, { projection: { username: 1 } }).toArray()).map((u) => [u._id, u.username]));
  return posts.map((p) => ({ locale: p.locale, slug: p.slug, username: users.get(p.authorId) ?? "" }));
}

export async function getCommentCount(postId: string) {
  const db = await getDb();
  return db.comments.countDocuments({ postId, status: "visible" });
}

export async function getMoreFromAuthor(authorId: string, locale: string, excludeId: string, visitorId?: string | null) {
  const db = await getDb();
  const posts = await db.posts.find({ ...LIVE, authorId, locale: contentLocale(locale), _id: { $ne: excludeId } }, { projection: listProjection }).sort({ publishedAt: -1 }).limit(4).toArray() as PostDoc[];
  return hydrate(db, await localizePosts(db, posts, locale), visitorId);
}

export async function getAuthorPosts(authorId: string, locale: string, visitorId?: string | null) {
  const db = await getDb();
  const posts = await db.posts.find({ ...LIVE, authorId, locale: contentLocale(locale) }, { projection: listProjection }).sort({ publishedAt: -1 }).toArray() as PostDoc[];
  return hydrate(db, await localizePosts(db, posts, locale), visitorId);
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
  const posts = await db.posts.find(LIVE, { projection: { slug: 1, locale: 1, updatedAt: 1, translationGroupId: 1, contentType: 1, categoryId: 1 } }).toArray();
  return posts.map((p) => ({
    slug: p.slug, locale: p.locale, updatedAt: p.updatedAt, group: p.translationGroupId,
    // Listings in every language are built from the English originals, so only those decide which
    // listing pages have content.
    canonical: p.locale === CANONICAL_LOCALE, contentType: p.contentType, categoryId: p.categoryId,
  }));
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
  const perPage = Math.min(Math.max(o.perPage ?? 12, 1), 50);
  const and: Filter<PostDoc>[] = [{ ...LIVE, locale: contentLocale(o.locale) }];
  if (o.contentTypes?.length) and.push({ contentType: { $in: o.contentTypes } });
  if (o.categoryId) and.push({ categoryId: o.categoryId });
  if (o.excludeIds?.length) and.push({ _id: { $nin: o.excludeIds } });
  const q = o.q?.trim().slice(0, 100);
  if (q) {
    const rx = { $regex: escapeRegex(q), $options: "i" };
    const groups = await matchingTranslationGroups(db, o.locale, q);
    and.push({ $or: [{ title: rx }, { subtitle: rx }, { tags: rx }, { byline: rx }, ...(groups.length ? [{ translationGroupId: { $in: groups } }] : [])] });
  }
  const filter = { $and: and };
  const total = await db.posts.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Math.max(1, Math.floor(o.page ?? 1) || 1), pages);
  const rows = await db.posts.find(filter, { projection: listProjection }).sort({ publishedAt: -1, _id: -1 })
    .skip((page - 1) * perPage).limit(perPage).toArray() as PostDoc[];
  return { posts: await hydrate(db, await localizePosts(db, rows, o.locale), o.visitorId), total, page, pages, perPage };
}

/** Everything the home page needs, in one round of queries. */
export async function getHomeData(locale: string, visitorId?: string | null, showcaseIds: string[] = [], topBlogIds: string[] = [], moreStoryIds: string[] = []) {
  const db = await getDb();
  const dataLocale = contentLocale(locale);
  const [localizedShowcaseIds, localizedTopBlogIds, localizedMoreStoryIds] = await Promise.all([
    localizedSelectionIds(db, showcaseIds, CANONICAL_LOCALE),
    localizedSelectionIds(db, topBlogIds, CANONICAL_LOCALE),
    localizedSelectionIds(db, moreStoryIds, CANONICAL_LOCALE),
  ]);
    const base = { ...LIVE, locale: dataLocale };
    const [featuredDoc, news, blog, categories, showcase, topBlogDocs, moreStoryDocs] = await Promise.all([
    db.posts.findOne({ ...base, isFeatured: true, coverImage: { $ne: null } }, { projection: listProjection, sort: { publishedAt: -1 } })
      .then((d) => d ?? db.posts.findOne({ ...base, coverImage: { $ne: null } }, { projection: listProjection, sort: { publishedAt: -1 } })),
    db.posts.find({ ...base, contentType: { $in: NEWS_TYPES } }, { projection: listProjection }).sort({ publishedAt: -1 }).limit(5).toArray(),
    db.posts.find({ ...base, contentType: { $in: BLOG_TYPES } }, { projection: listProjection }).sort({ publishedAt: -1 }).limit(6).toArray(),
    getCategories(locale),
      localizedShowcaseIds.length ? db.posts.find({ ...base, _id: { $in: localizedShowcaseIds }, contentType: { $in: BLOG_TYPES } }, { projection: listProjection }).toArray() : Promise.resolve([]),
      localizedTopBlogIds.length ? db.posts.find({ ...base, _id: { $in: localizedTopBlogIds }, contentType: { $in: BLOG_TYPES } }, { projection: listProjection }).toArray() : Promise.resolve([]),
      localizedMoreStoryIds.length ? db.posts.find({ ...base, _id: { $in: localizedMoreStoryIds } }, { projection: listProjection }).toArray() : Promise.resolve([]),
  ]);
  // the news strip falls back to the latest stories of any kind, so the section is never empty on a young site
  const newsDocs = news.length ? news : await db.posts.find(base, { projection: listProjection }).sort({ publishedAt: -1 }).limit(5).toArray();
    const [hero, newsList, blogList, showcaseList, topBlogList, moreStoryList] = await Promise.all([
    featuredDoc ? hydrate(db, await localizePosts(db, [featuredDoc as PostDoc], locale), visitorId).then((x) => x[0] ?? null) : null,
    hydrate(db, await localizePosts(db, newsDocs as PostDoc[], locale), visitorId),
    hydrate(db, await localizePosts(db, blog as PostDoc[], locale), visitorId),
      hydrate(db, await localizePosts(db, showcase as PostDoc[], locale), visitorId),
      hydrate(db, await localizePosts(db, topBlogDocs as PostDoc[], locale), visitorId),
      hydrate(db, await localizePosts(db, moreStoryDocs as PostDoc[], locale), visitorId),
  ]);
    return { hero, news: newsList, blog: blogList, showcase: showcaseList, topBlogs: topBlogList, moreStories: moreStoryList, categories };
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
  const dataLocale = contentLocale(locale);
  const [cats, counts] = await Promise.all([
    db.categories.find().sort({ order: 1, _id: 1 }).toArray(),
    db.posts.aggregate<{ _id: string; n: number }>([
      { $match: { ...LIVE, locale: dataLocale, categoryId: { $ne: null } } }, { $group: { _id: "$categoryId", n: { $sum: 1 } } },
    ]).toArray(),
  ]);
  const n = new Map(counts.map((c) => [c._id, c.n]));
  return cats.map((c) => toView(c, requestedLocale(locale), n.get(c._id) ?? 0));
}

export async function getCategoryBySlug(slug: string, locale: string) {
  const db = await getDb();
  const c = await db.categories.findOne({ slug });
  if (!c) return null;
  const count = await db.posts.countDocuments({ ...LIVE, locale: contentLocale(locale), categoryId: c._id });
  return { ...toView(c, requestedLocale(locale), count), updatedAt: c.updatedAt };
}

/** Same category first, then the newest stories, never the post itself. */
export async function getRelatedPosts(post: Pick<Post, "id" | "categoryId" | "locale">, visitorId?: string | null, limit = 3) {
  const db = await getDb();
  const base = { ...LIVE, locale: contentLocale(post.locale) };
  const same = post.categoryId
    ? await db.posts.find({ ...base, categoryId: post.categoryId, _id: { $ne: post.id } }, { projection: listProjection }).sort({ publishedAt: -1 }).limit(limit).toArray()
    : [];
  const rest = same.length < limit
    ? await db.posts.find({ ...base, _id: { $nin: [post.id, ...same.map((x) => x._id)] } }, { projection: listProjection }).sort({ publishedAt: -1 }).limit(limit - same.length).toArray()
    : [];
  return hydrate(db, await localizePosts(db, [...same, ...rest] as PostDoc[], post.locale), visitorId);
}

/* ------------------------------------------------------------------ */
/* Pages, writers, sitemaps                                            */
/* ------------------------------------------------------------------ */

export async function getPage(key: PageKey): Promise<SitePage | null> {
  const db = await getDb();
  const page = toApp(await db.pages.findOne({ _id: key })) as SitePage | null;
  if (!page) return null;
  return { ...page, content: Object.fromEntries(Object.entries(page.content).map(([locale, html]) => [locale, sanitizeRichHtml(html)])) as SitePage["content"] };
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
  return (await db.categories.find({}, { projection: { slug: 1, updatedAt: 1 } }).toArray()).map((c) => ({ id: c._id, slug: c.slug, updatedAt: c.updatedAt }));
}

export async function getPagesForSitemap() {
  const db = await getDb();
  return (await db.pages.find({}, { projection: { updatedAt: 1 } }).toArray()).map((p) => ({ key: p._id, updatedAt: p.updatedAt }));
}

/** Articles published in the last 48 hours (Google News sitemap). */
export async function getRecentForNewsSitemap(hours = 48) {
  const db = await getDb();
  const since = new Date(Date.now() - hours * 3600_000);
  const posts = await db.posts.find({ ...LIVE, publishedAt: { $gte: since, $lte: new Date() } }, { projection: { slug: 1, locale: 1, title: 1, publishedAt: 1 } })
    .sort({ publishedAt: -1 }).limit(1000).toArray();
  return posts.map((p) => ({ slug: p.slug, locale: p.locale, title: p.title, publishedAt: p.publishedAt! }));
}

/* ------------------------------------------------------------------ */
/* Article sidebar: hot, recent and most-viewed stories                */
/* ------------------------------------------------------------------ */

export type SidebarPosts = { hot: FeedPost[]; recent: FeedPost[]; viewed: FeedPost[] };
type SidebarSectionConfig = { enabled: boolean; postIds: string[]; autoFill: boolean };
export type SidebarConfig = { perList: number; hot: SidebarSectionConfig; recent: SidebarSectionConfig; viewed: SidebarSectionConfig };
const AUTO_SECTION: SidebarSectionConfig = { enabled: true, postIds: [], autoFill: true };
const SIDEBAR_DEFAULT: SidebarConfig = { perList: 4, hot: AUTO_SECTION, recent: AUTO_SECTION, viewed: AUTO_SECTION };

/**
 * Three published, already-live lists for the article sidebar (never the story being read). Stories an admin
 * pinned come first, in their order; the rest is filled automatically (hot = featured/likes/views, recent =
 * newest, viewed = view count) unless auto-fill is off. Stories are not repeated across lists while enough
 * others exist.
 */
export async function getSidebarPosts(post: Pick<Post, "id" | "translationGroupId" | "locale">, locale: string, config: SidebarConfig = SIDEBAR_DEFAULT): Promise<SidebarPosts> {
  const db = await getDb();
  const perList = config.perList;
  const exclude = [post.id];
  if (post.translationGroupId) {
    const siblings = await db.posts.find({ translationGroupId: post.translationGroupId }, { projection: { _id: 1 } }).toArray();
    exclude.push(...siblings.map((s) => s._id));
  }
  const base = { ...LIVE, locale: CANONICAL_LOCALE, _id: { $nin: exclude }, publishedAt: { $lte: new Date() } };
  const pool = perList * 3;
  const none = Promise.resolve([] as PostDoc[]);
  const find = (on: boolean, sort: Record<string, 1 | -1>) =>
    on ? db.posts.find(base, { projection: listProjection }).sort(sort).limit(pool).toArray() as Promise<PostDoc[]> : none;
  const pinnedIds = [...new Set([config.hot, config.recent, config.viewed].flatMap((c) => (c.enabled ? c.postIds : [])))].filter((id) => !exclude.includes(id));
  const [hot, recent, viewed, pinnedRows] = await Promise.all([
    find(config.hot.enabled && config.hot.autoFill, { isFeatured: -1, likes: -1, views: -1, publishedAt: -1 }),
    find(config.recent.enabled && config.recent.autoFill, { publishedAt: -1 }),
    find(config.viewed.enabled && config.viewed.autoFill, { views: -1, publishedAt: -1 }),
    pinnedIds.length ? db.posts.find({ ...LIVE, publishedAt: { $lte: new Date() }, _id: { $in: pinnedIds } }, { projection: listProjection }).toArray() as Promise<PostDoc[]> : none,
  ]);
  const pinnedById = new Map(pinnedRows.map((p) => [p._id, p]));
  // pinned stories are reserved up front so auto-fill in another list never takes them
  const used = new Set<string>(pinnedRows.map((p) => p._id));
  const take = (section: SidebarSectionConfig, auto: PostDoc[]) => {
    if (!section.enabled) return [];
    const pinned = section.postIds.map((id) => pinnedById.get(id)).filter((p): p is PostDoc => !!p).slice(0, perList);
    const rest = auto.filter((p) => !pinned.some((x) => x._id === p._id));
    const chosen = [...pinned, ...rest.filter((p) => !used.has(p._id)), ...rest.filter((p) => used.has(p._id))].slice(0, perList);
    chosen.forEach((p) => used.add(p._id));
    return chosen;
  };
  const picked = { hot: take(config.hot, hot), recent: take(config.recent, recent), viewed: take(config.viewed, viewed) };
  const all = [...new Map([...picked.hot, ...picked.recent, ...picked.viewed].map((p) => [p._id, p])).values()];
  const feed = await hydrate(db, await localizePosts(db, all, locale));
  const byCanon = new Map(all.map((p, i) => [p._id, feed[i]]));
  const out = (list: PostDoc[]) => list.map((p) => byCanon.get(p._id)).filter((f): f is FeedPost => !!f);
  return { hot: out(picked.hot), recent: out(picked.recent), viewed: out(picked.viewed) };
}

/* ------------------------------------------------------------------ */
/* Categories page: per-category recommendation sidebar                */
/* ------------------------------------------------------------------ */

/**
 * Stories for one category's sidebar on /categories. The configured source fills first, then the fallback,
 * never repeating a story and never the lead story shown beside it. Only live, already-published posts.
 * With `crossCategory` off, automatic sources stay inside the category (manual picks are always honoured).
 */
export async function getCategorySidebarPosts(categoryId: string, excludeIds: string[], locale: string, cfg: CategorySidebarConfig): Promise<FeedPost[]> {
  if (!cfg.enabled || cfg.limit < 1) return [];
  const db = await getDb();
  const base = { ...LIVE, locale: CANONICAL_LOCALE, publishedAt: { $lte: new Date() } };
  const chosen: PostDoc[] = [];
  // also exclude every translation of the excluded stories (the lead may be a localized copy)
  const groups = (await db.posts.find({ _id: { $in: excludeIds } }, { projection: { translationGroupId: 1 } }).toArray()).map((p) => p.translationGroupId).filter(Boolean) as string[];
  const siblings = groups.length ? await db.posts.find({ translationGroupId: { $in: groups } }, { projection: { _id: 1 } }).toArray() : [];
  const taken = new Set([...excludeIds, ...siblings.map((p) => p._id)]);
  const add = (rows: PostDoc[]) => { for (const p of rows) { if (chosen.length >= cfg.limit) break; if (!taken.has(p._id)) { taken.add(p._id); chosen.push(p); } } };
  const sorts: Record<string, Record<string, 1 | -1>> = {
    recent: { publishedAt: -1 }, category: { publishedAt: -1 },
    hot: { isFeatured: -1, likes: -1, views: -1, publishedAt: -1 }, viewed: { views: -1, publishedAt: -1 },
  };
  const auto = async (source: string, sameCategoryOnly: boolean) => {
    const need = cfg.limit - chosen.length;
    if (need <= 0 || !sorts[source]) return;
    const filter = { ...base, _id: { $nin: [...taken] }, ...(sameCategoryOnly ? { categoryId } : {}) };
    add(await db.posts.find(filter, { projection: listProjection }).sort(sorts[source]).limit(need).toArray() as PostDoc[]);
  };

  if (cfg.source === "manual") {
    const ids = cfg.postIds.filter((id) => !taken.has(id));
    if (ids.length) {
      const rows = await db.posts.find({ ...base, _id: { $in: ids } }, { projection: listProjection }).toArray() as PostDoc[];
      const byId = new Map(rows.map((p) => [p._id, p]));
      add(ids.map((id) => byId.get(id)).filter((p): p is PostDoc => !!p));
    }
  } else {
    await auto(cfg.source, cfg.source === "category" || !cfg.crossCategory);
  }
  if (chosen.length < cfg.limit && cfg.fallback !== "none") {
    // same category first, then (if allowed) the rest of the site
    await auto(cfg.fallback, true);
    if (cfg.crossCategory) await auto(cfg.fallback, false);
  }
  return hydrate(db, await localizePosts(db, chosen, locale));
}
