import assert from "node:assert/strict";
import test from "node:test";
import { resolveStorageConfig, validateRuntimeConfig } from "./runtime-config";

const production = {
  NODE_ENV: "production", MONGODB_URI: "mongodb://db.internal/playsphereworld", MONGODB_DB: "playsphereworld-prod",
  NEXT_PUBLIC_SITE_URL: "https://news.example.com", NEXT_PUBLIC_SITE_NAME: "PlaySphereWorld",
  COMMENT_HASH_SECRET: "x".repeat(32), STORAGE_MODE: "r2", R2_ACCOUNT_ID: "account", R2_ACCESS_KEY_ID: "key",
  R2_SECRET_ACCESS_KEY: "secret", R2_BUCKET_NAME: "bucket", R2_PUBLIC_URL: "https://media.example.com",
};

test("production runtime validation rejects missing secrets and localhost canonical URLs without connecting", () => {
  assert.throws(() => validateRuntimeConfig({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "http://localhost:3000" }, "runtime"), /configuration/i);
  assert.doesNotThrow(() => validateRuntimeConfig(production, "runtime"));
});

test("build validation does not require runtime database credentials", () => {
  assert.doesNotThrow(() => validateRuntimeConfig({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://news.example.com", NEXT_PUBLIC_SITE_NAME: "PlaySphereWorld" }, "build"));
});

test("production storage cannot silently select release-local disk", () => {
  assert.throws(() => resolveStorageConfig({ NODE_ENV: "production" }, "/srv/releases/42"), /STORAGE_MODE/);
  assert.throws(() => resolveStorageConfig({ NODE_ENV: "production", STORAGE_MODE: "filesystem", UPLOADS_DIR: "/srv/releases/42/uploads" }, "/srv/releases/42"), /outside/i);
  assert.equal(resolveStorageConfig(production, "/srv/releases/42").mode, "r2");
});
