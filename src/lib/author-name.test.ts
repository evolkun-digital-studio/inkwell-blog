import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_AUTHOR_NAME, resolveAuthorName } from "./author-name";

test("uses Rafael as the default public author name", () => {
  assert.equal(DEFAULT_AUTHOR_NAME, "Rafael");
  assert.equal(resolveAuthorName(null), "Rafael");
});

test("replaces legacy admin identity bylines", () => {
  const account = { name: "Site Admin", username: "admin" };
  assert.equal(resolveAuthorName("Site Admin", account), "Rafael");
  assert.equal(resolveAuthorName("ADMIN", account), "Rafael");
});

test("preserves a custom per-post byline", () => {
  assert.equal(resolveAuthorName("Avery Stone", { name: "Site Admin", username: "admin" }), "Avery Stone");
});
