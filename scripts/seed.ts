export {};
// Explicit non-production demo seed. Never runs during application startup.
// Usage: ALLOW_DEMO_SEED=true SEED_EXPECTED_DB=playsphereworld-dev npm run db:seed
if (process.env.NODE_ENV === "production" || process.env.ALLOW_DEMO_SEED !== "true") {
  console.error("Demo seeding is disabled. Set ALLOW_DEMO_SEED=true in a non-production environment.");
  process.exit(2);
}
const expected = process.env.SEED_EXPECTED_DB?.trim();
if (!expected || expected !== process.env.MONGODB_DB?.trim()) {
  console.error("SEED_EXPECTED_DB must exactly match MONGODB_DB.");
  process.exit(2);
}
const { readBootstrapAdmin } = await import("../src/lib/admin-bootstrap");
const admin = readBootstrapAdmin();
const { getDb } = await import("../src/db/index");
const { seedIfEmpty } = await import("../src/db/seed");
const db = await getDb();
if (db.db.databaseName !== expected) throw new Error("Connected database identity does not match SEED_EXPECTED_DB.");
await seedIfEmpty(db, admin);
console.log("Demo seed complete (skipped if the database already had users).");
process.exit(0);
