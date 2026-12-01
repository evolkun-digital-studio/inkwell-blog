export {};
// Legacy compatibility entry point. Prefer the versioned `npm run db:migrate` command.
const uri = process.env.MIGRATION_MONGODB_URI?.trim();
const dbName = process.env.MIGRATION_MONGODB_DB?.trim() || process.env.MIGRATION_EXPECTED_DB?.trim();
if (!uri || !dbName) throw new Error("Dedicated migration URI and database identity are required.");
const { connectDb } = await import("../src/db/index");
const { assertMigrationAuthorization } = await import("../src/db/migration-runner");
const { migrateCategories, ensurePages } = await import("../src/db/migrations");
assertMigrationAuthorization(process.env, dbName);
const db = await connectDb({ uri, dbName });
if (db.db.databaseName !== dbName) throw new Error("Connected database identity does not match the requested database.");
const r = await migrateCategories(db);
await ensurePages(db);
console.log(`Categories: ${r.created} created, ${r.linked} posts linked; pages ensured.`);
process.exit(0);
