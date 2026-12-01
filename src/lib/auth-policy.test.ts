import assert from "node:assert/strict";
import test from "node:test";
import { isAdministratorRole, isStaffRole } from "./auth-policy";

test("only administrator and sub-administrator roles pass the staff policy", () => {
  assert.equal(isStaffRole(null), false);
  assert.equal(isStaffRole({ role: "reader" }), false);
  assert.equal(isStaffRole({ role: "subadmin" }), true);
  assert.equal(isStaffRole({ role: "admin" }), true);
});

test("sub-administrators cannot pass administrator-only privilege checks", () => {
  assert.equal(isAdministratorRole({ role: "subadmin" }), false);
  assert.equal(isAdministratorRole({ role: "admin" }), true);
});
