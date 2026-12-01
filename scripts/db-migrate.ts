export {};
import { connectDb } from "../src/db/index";
import { applyMigrations, migrationStatus } from "../src/db/migration-runner";

const action = process.argv[2];
if (!(["plan", "status", "apply"] as string[]).includes(action)) {
  console.error("Usage: db-migrate.ts <plan|status|apply>");
  process.exit(2);
}
const uri = process.env.MIGRATION_MONGODB_URI?.trim();
const dbName = process.env.MIGRATION_MONGODB_DB?.trim() || process.env.MIGRATION_EXPECTED_DB?.trim();
if (!uri || !dbName) {
  console.error("MIGRATION_MONGODB_URI and MIGRATION_MONGODB_DB (or MIGRATION_EXPECTED_DB) are required.");
  process.exit(2);
}
const db = await connectDb({ uri, dbName });
if (action === "apply") {
  const applied = await applyMigrations(db);
  console.log(applied.length ? `Applied migrations: ${applied.join(", ")}` : "No pending migrations.");
} else {
  const rows = await migrationStatus(db);
  for (const row of rows) console.log(`${row.applied ? "applied" : "pending"}\t${row.id}\t${row.name}`);
  if (action === "plan") console.log("Plan mode is read-only; no database writes were performed.");
}
process.exit(0);
