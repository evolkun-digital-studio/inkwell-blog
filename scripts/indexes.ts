export {};
// Connects once to MONGODB_URI and creates all indexes. Usage: npm run db:setup
process.env.SEED_DEMO = "false";
const { getDb } = await import("../src/db/index");
const db = await getDb();
console.log(`✓ connected to "${db.db.databaseName}" and created indexes`);
process.exit(0);
