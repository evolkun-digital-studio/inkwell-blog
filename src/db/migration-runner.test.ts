import assert from "node:assert/strict";
import test from "node:test";
import { assertMigrationAuthorization } from "./migration-runner";

test("migration writes require a dedicated URI and an exact database identity", () => {
  const base = { MIGRATION_ALLOW_WRITE: "true", MIGRATION_MONGODB_URI: "mongodb://migration-user@db/", MIGRATION_EXPECTED_DB: "playsphereworld-test" };
  assert.doesNotThrow(() => assertMigrationAuthorization(base, "playsphereworld-test"));
  assert.throws(() => assertMigrationAuthorization({}, "playsphereworld-test"), /MIGRATION_ALLOW_WRITE/);
  assert.throws(() => assertMigrationAuthorization({ ...base, MIGRATION_EXPECTED_DB: "other" }, "playsphereworld-test"), /identity/i);
});

test("production migration writes require a second explicit acknowledgement", () => {
  const env = { NODE_ENV: "production", MIGRATION_ALLOW_WRITE: "true", MIGRATION_MONGODB_URI: "mongodb://migration-user@db/", MIGRATION_EXPECTED_DB: "playsphereworld-prod" };
  assert.throws(() => assertMigrationAuthorization(env, "playsphereworld-prod"), /production/i);
  assert.doesNotThrow(() => assertMigrationAuthorization({ ...env, MIGRATION_ALLOW_PRODUCTION: "true" }, "playsphereworld-prod"));
});
