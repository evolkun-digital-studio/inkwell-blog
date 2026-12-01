import assert from "node:assert/strict";
import test from "node:test";
import { readBootstrapAdmin } from "./admin-bootstrap";

test("bootstrap credentials are explicit and passwords require at least 12 characters", () => {
  assert.throws(() => readBootstrapAdmin({}), /ADMIN_LOGIN/);
  assert.throws(() => readBootstrapAdmin({ ADMIN_LOGIN: "owner@example.com", ADMIN_PASSWORD: "short" }), /12/);
  assert.deepEqual(readBootstrapAdmin({ ADMIN_LOGIN: " Owner@Example.com ", ADMIN_PASSWORD: "correct horse battery" }), {
    email: "owner@example.com", password: "correct horse battery",
  });
});

test("bootstrap login identifiers cannot contain whitespace", () => {
  assert.throws(() => readBootstrapAdmin({ ADMIN_LOGIN: "not a login", ADMIN_PASSWORD: "correct horse battery" }), /login/i);
});
