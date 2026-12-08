import "server-only";
import type { Filter, Sort } from "mongodb";
import { escapeRegex, getDb, toApp, type DB } from "@/db";
import type { Comment, Doc, Post } from "@/db/schema";
import { sanitizeRichHtml } from "@/lib/sanitize-html";
import { resolveAuthorName } from "@/lib/author-name";

type PostDoc = Doc<Post>;

export type StudioRow = {
  id: string; title: string; slug: string; coverImage: string | null; status: string; locale: string; contentType: string;
  publishedAt: Date | null; scheduledAt: Date | null; updatedAt: Date; deletedAt: Date | null; likes: number; views: number;
  originalityScore: number | null; authorName: string; authorUsername: string; isFeatured: boolean;
};

const rowProjection = { content: 0 } as const;

async function toRows(db: DB, posts: PostDoc[]): Promise<StudioRow[]> {
  const users = new Map((await db.users.find({ _id: { $in: [...new Set(posts.map((p) => p.authorId))] } }, { projection: { name: 1, username: 1 } }).toArray()).map((u) => [u._id, u]));
  return posts.map((p) => ({
    id: p._id, title: p.title, slug: p.slug, coverImage: p.coverImage, status: p.status, locale: p.locale, contentType: p.contentType,
    publishedAt: p.publishedAt, scheduledAt: p.scheduledAt, updatedAt: p.updatedAt, deletedAt: p.deletedAt, likes: p.likes, views: p.views,
    originalityScore: p.originalityScore, authorName: resolveAuthorName(p.byline, users.get(p.authorId)),
    authorUsername: users.get(p.authorId)?.username ?? "", isFeatured: p.isFeatured,
  }));
}

export async function studioArticles(opts: { tab?: string; q?: string; type?: string; sort?: string }) {
  const db = await getDb();
  const tab = opts.tab ?? "all";
  const f: Filter<PostDoc> = tab === "deleted" ? { deletedAt: { $ne: null } } : { deletedAt: null, ...(tab !== "all" ? { status: tab } : {}) };
  if (opts.q) {
    const rx = { $regex: escapeRegex(opts.q), $options: "i" };
    f.$or = [{ title: rx }, { slug: rx }, { tags: rx }];
  }
  if (opts.type && opts.type !== "all") f.contentType = opts.type;
  const sort: Sort = opts.sort === "title" ? { title: 1 } : opts.sort === "published" ? { publishedAt: -1 } : opts.sort === "likes" ? { likes: -1 } : { updatedAt: -1 };
  return toRows(db, await db.posts.find(f, { projection: rowProjection }).sort(sort).limit(300).toArray() as PostDoc[]);
}

export async function studioCounts() {
  const db = await getDb();
  const rows = await db.posts.aggregate<{ _id: { status: string; deleted: boolean }; n: number }>([
    { $group: { _id: { status: "$status", deleted: { $ne: [{ $ifNull: ["$deletedAt", null] }, null] } }, n: { $sum: 1 } } },
  ]).toArray().catch(async () => {
    // fallback for servers without $ifNull/$ne expression support
    const all = await db.posts.find({}, { projection: { status: 1, deletedAt: 1 } }).toArray();
    const m = new Map<string, number>();
    for (const p of all) { const k = `${p.status}|${!!p.deletedAt}`; m.set(k, (m.get(k) ?? 0) + 1); }
    return [...m].map(([k, n]) => ({ _id: { status: k.split("|")[0], deleted: k.endsWith("true") }, n }));
  });
  const c = { all: 0, draft: 0, published: 0, unpublished: 0, scheduled: 0, deleted: 0 } as Record<string, number>;
  for (const r of rows) {
    if (r._id.deleted) c.deleted += r.n;
    else { c.all += r.n; c[r._id.status] = (c[r._id.status] ?? 0) + r.n; }
  }
  return c;
}

/** Every live English story (blog and news) for the article-sidebar pickers; translations follow automatically. */
/** Live English stories with their category, for the Categories-page sidebar picker. */
export async function categorySidebarPickerPosts() {
  const db = await getDb();
  return db.posts.find({ status: "published", deletedAt: null, locale: "en", publishedAt: { $lte: new Date() } },
    { projection: { title: 1, categoryId: 1, coverImage: 1 } }).sort({ publishedAt: -1, _id: -1 }).limit(500).toArray();
}

export async function sidebarPickerPosts() {
  const db = await getDb();
  return db.posts.find({ status: "published", deletedAt: null, locale: "en", publishedAt: { $lte: new Date() } },
    { projection: { title: 1, contentType: 1 } }).sort({ publishedAt: -1, _id: -1 }).limit(300).toArray();
}

export async function publishedShowcasePosts() {
  const db = await getDb();
  return db.posts.find({ status: "published", deletedAt: null, contentType: { $in: ["journal", "guide", "case-study"] }, coverImage: { $ne: null } },
    { projection: { title: 1, slug: 1, locale: 1, coverImage: 1 } }).sort({ publishedAt: -1, _id: -1 }).limit(50).toArray();
}

export async function studioOverview() {
  const db = await getDb();
  const [recent, queue, acts, pendingComments, likesViews] = await Promise.all([
    db.posts.find({ deletedAt: null }, { projection: rowProjection }).sort({ updatedAt: -1 }).limit(6).toArray(),
    db.posts.find({ status: "scheduled", deletedAt: null }, { projection: rowProjection }).sort({ scheduledAt: 1 }).limit(5).toArray(),
    studioActivity(8),
    db.comments.countDocuments({ status: "pending" }),
    db.posts.find({ deletedAt: null }, { projection: { likes: 1, views: 1 } }).toArray(),
  ]);
  return {
    recent: await toRows(db, recent as PostDoc[]), queue: await toRows(db, queue as PostDoc[]), activity: acts, pendingComments,
    likes: likesViews.reduce((n, p) => n + (p.likes ?? 0), 0), views: likesViews.reduce((n, p) => n + (p.views ?? 0), 0),
  };
}

export async function studioActivity(limit = 100) {
  const db = await getDb();
  const rows = await db.activity.find().sort({ createdAt: -1 }).limit(limit).toArray();
  const users = new Map((await db.users.find({ _id: { $in: [...new Set(rows.map((r) => r.userId).filter(Boolean) as string[])] } }, { projection: { name: 1 } }).toArray()).map((u) => [u._id, u.name]));
  return rows.map((r) => ({ id: r._id, action: r.action, targetId: r.targetId, targetTitle: r.targetTitle, createdAt: r.createdAt, name: r.userId ? users.get(r.userId) ?? null : null }));
}

export async function studioCalendar(from: Date, to: Date) {
  const db = await getDb();
  const posts = await db.posts.find({
    deletedAt: null, status: { $ne: "draft" },
    $or: [{ status: "scheduled", scheduledAt: { $gte: from, $lt: to } }, { status: { $ne: "scheduled" }, publishedAt: { $gte: from, $lt: to } }],
  }, { projection: rowProjection }).toArray();
  return toRows(db, posts as PostDoc[]);
}

export async function studioSeoRows() {
  const db = await getDb();
  const rows = await db.posts.find({ deletedAt: null }, {
    projection: { title: 1, subtitle: 1, metaTitle: 1, metaDescription: 1, slug: 1, focusKeyword: 1, content: 1, coverImage: 1, coverAlt: 1, status: 1, locale: 1, originalityScore: 1 },
  }).sort({ updatedAt: -1 }).toArray();
  return rows.map((r) => toApp(r) as Pick<Post, "id" | "title" | "subtitle" | "metaTitle" | "metaDescription" | "slug" | "focusKeyword" | "content" | "coverImage" | "coverAlt" | "status" | "locale" | "originalityScore">);
}

/** Staff accounts (admins and sub-admins) with their article counts. */
export async function studioTeam() {
  const db = await getDb();
  const users = await db.users.find({ role: { $in: ["admin", "subadmin"] } }).sort({ name: 1 }).toArray();
  const counts = new Map((await db.posts.aggregate<{ _id: string; n: number }>([{ $match: { deletedAt: null, authorId: { $in: users.map((u) => u._id) } } }, { $group: { _id: "$authorId", n: { $sum: 1 } } }]).toArray()).map((c) => [c._id, c.n]));
  return users.map((u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt, posts: counts.get(u._id) ?? 0 }));
}

export type CommentRow = {
  id: string; parentId: string | null; name: string; avatar: string | null; text: string; status: string;
  createdAt: Date; postId: string; postTitle: string; postUrl: string | null; reported: boolean;
};

/** Comments for moderation, newest first, with optional post/status/report filters. */
export async function studioComments(opts: { status: "all" | "pending" | "visible" | "hidden"; postId?: string; reported?: boolean }) {
  const db = await getDb();
  const filter: Filter<Doc<Comment>> = {
    ...(opts.status === "all" ? {} : { status: opts.status }),
    ...(opts.postId ? { postId: opts.postId } : {}),
    ...(opts.reported ? { reported: true } : {}),
  };
  const [rows, pending, visible, hidden, reported, postRows] = await Promise.all([
    db.comments.find(filter).sort({ createdAt: -1 }).limit(300).toArray(),
    db.comments.countDocuments({ status: "pending" }),
    db.comments.countDocuments({ status: "visible" }),
    db.comments.countDocuments({ status: "hidden" }),
    db.comments.countDocuments({ reported: true }),
    db.posts.find({}, { projection: { title: 1, locale: 1, slug: 1, authorId: 1, commentsEnabled: 1 } }).sort({ title: 1 }).limit(1000).toArray(),
  ]);
  const posts = await db.posts.find({ _id: { $in: [...new Set(rows.map((r) => r.postId))] } }, { projection: { title: 1, slug: 1, locale: 1, authorId: 1, status: 1 } }).toArray();
  const users = new Map((await db.users.find({ _id: { $in: posts.map((p) => p.authorId) } }, { projection: { username: 1 } }).toArray()).map((u) => [u._id, u.username]));
  const pm = new Map(posts.map((p) => [p._id, p]));
  const list: CommentRow[] = rows.map((r) => {
    const p = pm.get(r.postId);
    return {
      id: r._id, parentId: r.parentId, name: r.author.name, avatar: r.author.avatar, text: r.text,
      status: r.status, createdAt: r.createdAt, postId: r.postId, postTitle: p?.title ?? "Deleted article", reported: r.reported,
      postUrl: p && p.status === "published" ? `/${p.locale}/@${users.get(p.authorId) ?? ""}/${p.slug}` : null,
    };
  });
  const selectedPost = opts.postId ? postRows.find((p) => p._id === opts.postId) : undefined;
  return {
    list,
    counts: { pending, visible, hidden, reported },
    posts: postRows.map((post) => ({ id: post._id, title: post.title, locale: post.locale, commentsEnabled: post.commentsEnabled !== false })),
    selectedPost: selectedPost ? { id: selectedPost._id, title: selectedPost.title, commentsEnabled: selectedPost.commentsEnabled !== false } : null,
  };
}

export async function studioMedia() {
  const db = await getDb();
  return (await db.mediaAssets.find().sort({ createdAt: -1 }).limit(300).toArray()).map((m) => toApp(m));
}

export async function studioPost(id: string) {
  const db = await getDb();
  const post = await db.posts.findOne({ _id: id });
  if (!post) return null;
  const author = await db.users.findOne({ _id: post.authorId }, { projection: { username: 1, name: 1 } });
  const appPost = toApp(post) as Post;
  return { post: { ...appPost, content: sanitizeRichHtml(appPost.content), coverCredit: appPost.coverCredit ? sanitizeRichHtml(appPost.coverCredit) : null }, authorUsername: author?.username ?? "", authorName: author?.name ?? "" };
}

/* ---------------- categories / pages / messages / media (admin) ---------------- */

/** Options for the editor's category select (English name, falls back to the other languages). */
export async function categoryOptions() {
  const db = await getDb();
  return (await db.categories.find({}, { projection: { name: 1, slug: 1 } }).sort({ order: 1 }).toArray())
    .map((c) => ({ id: c._id, slug: c.slug, name: c.name.en || c.name.nl || c.name.fr || c.slug }));
}

/** All categories with their post counts (every language, not deleted). */
export async function studioCategories() {
  const db = await getDb();
  const [cats, counts] = await Promise.all([
    db.categories.find().sort({ order: 1, _id: 1 }).toArray(),
    db.posts.aggregate<{ _id: string; n: number }>([{ $match: { deletedAt: null, categoryId: { $ne: null } } }, { $group: { _id: "$categoryId", n: { $sum: 1 } } }]).toArray(),
  ]);
  const n = new Map(counts.map((c) => [c._id, c.n]));
  return cats.map((c) => ({ ...(toApp(c) as Omit<typeof c, "_id"> & { id: string }), posts: n.get(c._id) ?? 0 }));
}

export async function studioPages() {
  const db = await getDb();
  return (await db.pages.find().toArray()).map((p) => toApp(p));
}

export async function studioPage(key: string) {
  const db = await getDb();
  const page = toApp(await db.pages.findOne({ _id: key as never }));
  if (!page) return null;
  return { ...page, content: Object.fromEntries(Object.entries(page.content).map(([locale, html]) => [locale, sanitizeRichHtml(html)])) as typeof page.content };
}

export async function unreadMessages() {
  const db = await getDb();
  return db.messages.countDocuments({ read: false });
}

export async function studioMessages(filter: "all" | "unread") {
  const db = await getDb();
  const [rows, unread, total] = await Promise.all([
    db.messages.find(filter === "unread" ? { read: false } : {}).sort({ createdAt: -1 }).limit(500).toArray(),
    db.messages.countDocuments({ read: false }),
    db.messages.countDocuments({}),
  ]);
  return { list: rows.map((m) => toApp(m)), unread, total };
}

/** Posts that use an image URL (as cover or inside the content). */
export async function mediaUsage(url: string) {
  const db = await getDb();
  const rx = new RegExp(`src="(${escapeRegex(url)}|${escapeRegex(url.replace(/&/g, "&amp;"))})"`);
  const posts = await db.posts.find({ deletedAt: null, $or: [{ coverImage: url }, { content: { $regex: rx } }] }, { projection: { title: 1, status: 1, locale: 1, coverImage: 1 } }).limit(100).toArray();
  return posts.map((p) => ({ id: p._id, title: p.title, status: p.status, locale: p.locale, asCover: p.coverImage === url }));
}
