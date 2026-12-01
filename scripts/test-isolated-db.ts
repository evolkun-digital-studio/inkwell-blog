export {};
import { connectDb, newId } from "../src/db/index";
import { applyMigrations, migrationStatus } from "../src/db/migration-runner";
import { isAdministratorRole, isStaffRole } from "../src/lib/auth-policy";
import { hashPassword, verifyPasswordOrDummy } from "../src/lib/password";

const uri = process.env.TEST_MONGODB_URI?.trim();
const dbName = process.env.TEST_MONGODB_DB?.trim();
const password = process.env.SMOKE_ADMIN_PASSWORD?.trim();
if (process.env.ALLOW_ISOLATED_DB_TEST !== "true" || !uri || !dbName || !password) {
  throw new Error("Explicit isolated database authorization, URI, name and smoke password are required.");
}
if (password.length < 12) throw new Error("SMOKE_ADMIN_PASSWORD must contain at least 12 characters.");
if (!/^playsphereworld_(?:ci|test)_[a-z0-9_-]+$/i.test(dbName)) throw new Error("Refusing a database without an isolated test name.");
const parsed = new URL(uri);
if (parsed.protocol !== "mongodb:" || !["127.0.0.1", "localhost", "[::1]"].includes(parsed.hostname) || parsed.host.includes(",")) {
  throw new Error("Isolated database tests require a single loopback MongoDB host.");
}

const db = await connectDb({ uri, dbName });
const existing = await db.db.listCollections({}, { nameOnly: true }).toArray();
if (existing.length) throw new Error("Isolated database must be empty before the test.");

const migrationEnv = {
  NODE_ENV: "test",
  MIGRATION_ALLOW_WRITE: "true",
  MIGRATION_MONGODB_URI: uri,
  MIGRATION_EXPECTED_DB: dbName,
};
const applied = await applyMigrations(db, migrationEnv);
const status = await migrationStatus(db);
if (!status.length || status.some((row) => !row.applied)) throw new Error("Not every migration was recorded as applied.");
if (applied.length !== status.length) throw new Error("Unexpected migration count for an empty database.");

const passwordHash = hashPassword(password);
if (!verifyPasswordOrDummy(password, passwordHash) || verifyPasswordOrDummy("wrong-password", passwordHash)) {
  throw new Error("Password verification regression.");
}
if (!isStaffRole({ role: "admin" }) || !isStaffRole({ role: "subadmin" }) || isAdministratorRole({ role: "subadmin" })) {
  throw new Error("Authorization policy regression.");
}

await db.users.insertOne({
  _id: newId(), username: "smokeadmin", name: "Smoke Administrator", email: "smoke-admin@example.invalid",
  bio: null, avatar: null, role: "admin", passwordHash, createdAt: new Date(),
});

const requiredCollections = ["_inkwell_migrations", "rate_limits", "sessions", "users"];
const collectionNames = new Set((await db.db.listCollections({}, { nameOnly: true }).toArray()).map((row) => row.name));
for (const name of requiredCollections) if (!collectionNames.has(name)) throw new Error(`Missing migrated collection: ${name}`);

console.log(`Isolated database verified: ${status.length} migrations, authentication policy and bootstrap account.`);
process.exit(0);
