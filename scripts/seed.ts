export {};
// Seeds demo users, publications and EN/NL/FR posts into MONGODB_URI (only if the database is empty).
// Usage: npm run db:seed
process.env.SEED_DEMO = "false"; // we call the seeder explicitly below
const { getDb } = await import("../src/db/index");
const { seedIfEmpty } = await import("../src/db/seed");
const db = await getDb();
await seedIfEmpty(db);
console.log("✓ seed complete (skipped if the database already had users)");
process.exit(0);
