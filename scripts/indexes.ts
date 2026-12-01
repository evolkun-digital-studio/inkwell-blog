export {};
// Backward-compatible explicit index command. Prefer the versioned `npm run db:migrate`.
const uri = process.env.MIGRATION_MONGODB_URI?.trim();
const dbName = process.env.MIGRATION_MONGODB_DB?.trim() || process.env.MIGRATION_EXPECTED_DB?.trim();
if (!uri || !dbName) throw new Error("Dedicated migration URI and database identity are required.");
const { connectDb, ensureIndexes } = await import("../src/db/index");
const { assertMigrationAuthorization } = await import("../src/db/migration-runner");
assertMigrationAuthorization(process.env, dbName);
const db = await connectDb({ uri, dbName });
if (db.db.databaseName !== dbName) throw new Error("Connected database identity does not match the requested database.");
await ensureIndexes(db);
console.log(`Created application indexes for the verified target database "${dbName}".`);
process.exit(0);
