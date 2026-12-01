import assert from "node:assert/strict";
import test from "node:test";
import { readiness, releaseIdentifier } from "./health";

test("readiness reports configuration and database failures without leaking details", async () => {
  assert.deepEqual(await readiness({ validate: () => { throw new Error("secret=value"); }, ping: async () => {} }), { ok: false, reason: "configuration" });
  assert.deepEqual(await readiness({ validate: () => {}, ping: async () => { throw new Error("mongodb://secret"); } }), { ok: false, reason: "database" });
});

test("readiness succeeds after validation and a bounded ping", async () => {
  assert.deepEqual(await readiness({ validate: () => {}, ping: async () => {}, timeoutMs: 50 }), { ok: true });
  assert.deepEqual(await readiness({ validate: () => {}, ping: () => new Promise(() => {}), timeoutMs: 5 }), { ok: false, reason: "database" });
});

test("release identifiers are accepted only in a log-safe form", () => {
  assert.equal(releaseIdentifier({ RELEASE_COMMIT: "8503e9bc8d3916e93e1ec05410b905769192f427" }), "8503e9bc8d3916e93e1ec05410b905769192f427");
  assert.equal(releaseIdentifier({ RELEASE_COMMIT: "bad\nheader" }), null);
});
