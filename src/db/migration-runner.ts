import type { Collection } from "mongodb";
import type { DB } from "./index";
import { ensureIndexes, migrateComments, migrateLegacyInteractions } from "./index";
import { ensurePages, migrateCategories } from "./migrations";

type Env = Record<string, string | undefined>;
type MigrationHistory = { _id: string; name: string; appliedAt: Date; owner: string };
type MigrationLock = { _id: string; owner: string; expiresAt: Date };
type Migration = { id: string; name: string; run: (db: DB) => Promise<unknown> };

const MIGRATIONS: Migration[] = [
  { id: "001", name: "expand categories and default pages", run: async (db) => ({ categories: await migrateCategories(db), pages: await ensurePages(db) }) },
  { id: "002", name: "add compatible comment fields", run: migrateComments },
  { id: "003", name: "add compatible interaction visitor keys", run: migrateLegacyInteractions },
  { id: "004", name: "create application indexes", run: ensureIndexes },
];

export function assertMigrationAuthorization(env: Env, databaseName: string) {
  if (env.MIGRATION_ALLOW_WRITE !== "true") throw new Error("MIGRATION_ALLOW_WRITE=true is required to apply migrations.");
  if (!env.MIGRATION_MONGODB_URI?.trim()) throw new Error("MIGRATION_MONGODB_URI is required; normal application credentials are never used for migration writes.");
  if (!env.MIGRATION_EXPECTED_DB?.trim() || env.MIGRATION_EXPECTED_DB !== databaseName) throw new Error("Migration database identity does not match MIGRATION_EXPECTED_DB.");
  if (env.NODE_ENV === "production" && env.MIGRATION_ALLOW_PRODUCTION !== "true") throw new Error("Production migration writes require MIGRATION_ALLOW_PRODUCTION=true.");
}

export async function migrationStatus(db: DB) {
  const history = db.db.collection<MigrationHistory>("_inkwell_migrations");
  const applied = new Map((await history.find({}, { projection: { name: 1, appliedAt: 1 } }).toArray()).map((row) => [row._id, row]));
  return MIGRATIONS.map((migration) => ({ id: migration.id, name: migration.name, applied: applied.has(migration.id), appliedAt: applied.get(migration.id)?.appliedAt ?? null }));
}

async function acquireLock(collection: Collection<MigrationLock>, owner: string) {
  const now = new Date();
  try {
    return await collection.findOneAndUpdate(
      { _id: "global", $or: [{ expiresAt: { $lte: now } }, { owner }] },
      { $set: { owner, expiresAt: new Date(now.getTime() + 10 * 60_000) } },
      { upsert: true, returnDocument: "after" },
    );
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return null;
    throw error;
  }
}

export async function applyMigrations(db: DB, env: Env = process.env) {
  assertMigrationAuthorization(env, db.db.databaseName);
  const owner = crypto.randomUUID();
  const locks = db.db.collection<MigrationLock>("_inkwell_migration_locks");
  const history = db.db.collection<MigrationHistory>("_inkwell_migrations");
  if (!await acquireLock(locks, owner)) throw new Error("Another migration process holds the database lock.");
  const applied: string[] = [];
  try {
    const done = new Set((await history.find({}, { projection: { _id: 1 } }).toArray()).map((row) => row._id));
    for (const migration of MIGRATIONS) {
      if (done.has(migration.id)) continue;
      await migration.run(db);
      await history.insertOne({ _id: migration.id, name: migration.name, appliedAt: new Date(), owner });
      applied.push(migration.id);
      await locks.updateOne({ _id: "global", owner }, { $set: { expiresAt: new Date(Date.now() + 10 * 60_000) } });
    }
    return applied;
  } finally {
    await locks.deleteOne({ _id: "global", owner });
  }
}
