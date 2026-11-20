export {};
// One-time migration: free-text post.category → categories collection + post.categoryId.
// It also runs automatically on first connect; this script lets you run it explicitly. Usage: npm run db:migrate
process.env.SEED_DEMO = "false";
const { getDb } = await import("../src/db/index");
const { migrateCategories, ensurePages } = await import("../src/db/migrations");
const db = await getDb();
const r = await migrateCategories(db);
await ensurePages(db);
console.log(`✓ categories: ${r.created} created, ${r.linked} posts linked · pages ensured`);
process.exit(0);
