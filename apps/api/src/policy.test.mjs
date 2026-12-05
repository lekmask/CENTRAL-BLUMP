import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAction } from "./policy.mjs";

test("ordinary action is allowed", () => {
  assert.equal(evaluateAction({ action: "list_files", actorRole: "user" }).allowed, true);
});
test("sensitive action requires OWNER approval", () => {
  const result = evaluateAction({ action: "delete_file", actorRole: "owner" });
  assert.equal(result.allowed, false);
  assert.equal(result.requiresOwnerApproval, true);
});
test("admin action is denied to non-owner", () => {
  assert.equal(evaluateAction({ action: "admin:manage_agents", actorRole: "user" }).allowed, false);
});
