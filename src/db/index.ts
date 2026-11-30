import { MongoClient, type Collection, type Db } from "mongodb";
import type * as T from "./schema";

/**
 * MongoDB connection (Atlas or any MongoDB-compatible server).
 * Set MONGODB_URI (and optionally MONGODB_DB, default "inkwell").
 * Indexes are created on first connect; demo content is seeded into an empty database
 * when SEED_DEMO is not "false" (defaults to on in development, off in production).
 */

type Cols = {
  users: Collection<T.Doc<T.User>>;
  sessions: Collection<T.Doc<T.Session>>;
  publications: Collection<T.Doc<T.Publication>>;
  posts: Collection<T.Doc<T.Post>>;
  likes: Collection<T.Doc<T.Like>>;
  comments: Collection<T.Doc<T.Comment>>;
  highlights: Collection<T.Doc<T.Highlight>>;
  revisions: Collection<T.Doc<T.Revision>>;
  activity: Collection<T.Doc<T.Activity>>;
  settings: Collection<T.Doc<T.Setting>>;
  plagiarismReports: Collection<T.Doc<T.PlagiarismReport>>;
  mediaAssets: Collection<T.Doc<T.MediaAsset>>;
  aiUsage: Collection<T.Doc<T.AIUsage>>;
  categories: Collection<T.Doc<T.Category>>;
  pages: Collection<T.Doc<T.SitePage>>;
  messages: Collection<T.Doc<T.Message>>;
  subscribers: Collection<T.Doc<T.Subscriber>>;
};
export type DB = Cols & { db: Db };

const g = globalThis as unknown as { __inkwellMongo?: Promise<DB> };

function wrap(db: Db): DB {
  return {
    db,
    users: db.collection("users"),
    sessions: db.collection("sessions"),
    publications: db.collection("publications"),
    posts: db.collection("posts"),
    likes: db.collection("likes"),
    comments: db.collection("comments"),
    highlights: db.collection("highlights"),
    revisions: db.collection("revisions"),
    activity: db.collection("activity"),
    settings: db.collection("settings"),
    plagiarismReports: db.collection("plagiarism_reports"),
    mediaAssets: db.collection("media_assets"),
    aiUsage: db.collection("ai_usage"),
    categories: db.collection("categories"),
    pages: db.collection("pages"),
    messages: db.collection("messages"),
    subscribers: db.collection("subscribers"),
  };
}

/**
 * One-time upgrade of data written by the old members-only version:
 * likes/highlights keyed by userId get a visitorId, old comments become "approved" guest comments,
 * and seeded like counts get backing like documents so recounting never drops them.
 */
async function migrate(c: DB) {
  const KEY = "__migration_free_site_v1";
  if (await c.settings.findOne({ _id: KEY })) return;
  await c.likes.dropIndex("userId_1_postId_1").catch(() => {});
  type Legacy = { _id: string; userId?: string; visitorId?: string; status?: string };
  for (const name of ["likes", "highlights"]) {
    const col = c.db.collection<Legacy>(name);
    for (const l of await col.find({ visitorId: { $exists: false } }).toArray()) {
      await col.updateOne({ _id: l._id }, { $set: { visitorId: `user-${l.userId ?? l._id}` }, $unset: { userId: "" } });
    }
  }
  const comments = c.db.collection<Legacy>("comments");
  for (const cm of await comments.find({ status: { $exists: false } }).toArray()) {
    const u = cm.userId ? await c.users.findOne({ _id: cm.userId }, { projection: { name: 1 } }) : null;
    await comments.updateOne({ _id: cm._id }, { $set: { status: "approved", name: u?.name ?? "Reader" }, $unset: { userId: "" } });
  }
  for (const p of await c.posts.find({ likes: { $gt: 0 } }, { projection: { likes: 1 } }).toArray()) {
    const missing = Math.min(p.likes - (await c.likes.countDocuments({ postId: p._id })), 500);
    if (missing > 0) {
      await c.likes.insertMany(Array.from({ length: missing }, (_, i) => ({
        _id: newId(), visitorId: `seed-${p._id}-${i}`, postId: p._id, createdAt: new Date(0),
      })), { ordered: false }).catch(() => {});
    }
  }
  await c.settings.updateOne({ _id: KEY }, { $set: { value: JSON.stringify(new Date().toISOString()) } }, { upsert: true });
}

async function ensureIndexes(c: DB) {
  const tasks: Promise<unknown>[] = [
    c.users.createIndex({ email: 1 }, { unique: true }),
    c.users.createIndex({ username: 1 }, { unique: true }),
    c.sessions.createIndex({ userId: 1 }),
    c.posts.createIndex({ slug: 1, locale: 1 }, { unique: true }),
    c.posts.createIndex({ status: 1, locale: 1, publishedAt: -1 }),
    c.posts.createIndex({ authorId: 1 }),
    c.posts.createIndex({ translationGroupId: 1 }),
    c.likes.createIndex({ visitorId: 1, postId: 1 }, { unique: true }),
    c.likes.createIndex({ postId: 1 }),
    c.comments.createIndex({ postId: 1, status: 1, createdAt: -1 }),
    c.comments.createIndex({ status: 1, createdAt: -1 }),
    c.highlights.createIndex({ postId: 1 }),
    c.revisions.createIndex({ postId: 1, createdAt: -1 }),
    c.activity.createIndex({ createdAt: -1 }),
    c.posts.createIndex({ categoryId: 1, status: 1, locale: 1, publishedAt: -1 }),
    c.posts.createIndex({ contentType: 1, status: 1, locale: 1, publishedAt: -1 }),
    c.categories.createIndex({ slug: 1 }, { unique: true }),
    c.categories.createIndex({ order: 1 }),
    c.messages.createIndex({ read: 1, createdAt: -1 }),
    c.subscribers.createIndex({ email: 1 }, { unique: true }),
    c.subscribers.createIndex({ createdAt: -1 }),
    c.mediaAssets.createIndex({ url: 1 }),
  ];
  await Promise.all(tasks);
  // TTL clean-up of expired sessions (supported on Atlas; ignored by servers without TTL support)
  await c.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch(() => {});
}

async function create(): Promise<DB> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set. Add your MongoDB Atlas connection string to .env.");
  if (uri.startsWith("mongodb+srv://")) {
    // On some machines (VPN/local DNS proxy) Node's resolver points at a server that refuses
    // SRV queries (querySrv ECONNREFUSED). Fall back to public resolvers if the SRV lookup fails.
    const dns = await import("node:dns");
    const host = new URL(uri.replace("mongodb+srv://", "http://")).hostname;
    try {
      await dns.promises.resolveSrv(`_mongodb._tcp.${host}`);
    } catch {
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
    }
  }
  const client = new MongoClient(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 15000 });
  await client.connect();
  const c = wrap(client.db(process.env.MONGODB_DB || "inkwell"));
  await c.db.command({ ping: 1 });
  console.info(`[db] MongoDB connected (${c.db.databaseName})`);
  await migrate(c);
  await ensureIndexes(c);
  const { migrateCategories, ensurePages } = await import("./migrations");
  await migrateCategories(c);
  await ensurePages(c);
  const seedDefault = process.env.NODE_ENV === "production" ? "false" : "true";
  if ((process.env.SEED_DEMO ?? seedDefault) !== "false") {
    const { seedIfEmpty } = await import("./seed");
    await seedIfEmpty(c);
  }
  return c;
}

export function getDb(): Promise<DB> {
  if (!g.__inkwellMongo) {
    g.__inkwellMongo = create().catch((e) => {
      g.__inkwellMongo = undefined;
      throw e;
    });
  }
  return g.__inkwellMongo;
}

/** Converts a stored document (`_id`) into the app shape (`id`). */
export function toApp<D extends { _id: string }>(d: D): Omit<D, "_id"> & { id: string };
export function toApp<D extends { _id: string }>(d: D | null): (Omit<D, "_id"> & { id: string }) | null;
export function toApp<D extends { _id: string }>(d: D | null) {
  if (!d) return null;
  const { _id, ...rest } = d;
  return { ...rest, id: _id };
}

export const newId = () => crypto.randomUUID();
export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** True for MongoDB duplicate-key errors (unique index violations). */
export const isDuplicate = (e: unknown) => (e as { code?: number })?.code === 11000;
