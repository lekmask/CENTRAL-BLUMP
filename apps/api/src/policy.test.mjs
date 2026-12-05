import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAction } from "./policy.mjs";

test("explicitly allowlisted read-only action is allowed", () => {
  const result = evaluateAction({ action: "list_files", actorRole: "user" });
  assert.equal(result.allowed, true);
  assert.equal(result.requiresOwnerApproval, false);
  assert.equal(result.reason, "read_only_allowlisted");
});

test("sensitive action requires OWNER approval and is not executed", () => {
  const result = evaluateAction({ action: "delete_file", actorRole: "owner" });
  assert.equal(result.allowed, false);
  assert.equal(result.requiresOwnerApproval, true);
  assert.equal(result.reason, "owner_approval_required");
});

test("admin action requires OWNER approval even for an OWNER actor", () => {
  const result = evaluateAction({ action: "admin:manage_agents", actorRole: "owner" });
  assert.equal(result.allowed, false);
  assert.equal(result.requiresOwnerApproval, true);
});

test("admin action is not allowed to a non-owner", () => {
  const result = evaluateAction({ action: "admin:manage_agents", actorRole: "user" });
  assert.equal(result.allowed, false);
});

test("unknown action is denied by default", () => {
  const result = evaluateAction({ action: "export_all_secrets", actorRole: "owner" });
  assert.equal(result.allowed, false);
  assert.equal(result.requiresOwnerApproval, false);
  assert.equal(result.reason, "action_not_allowlisted");
});

test("blank or invalid action is denied", () => {
  assert.equal(evaluateAction({ action: "  ", actorRole: "owner" }).reason, "invalid_action");
  assert.equal(evaluateAction({ action: null, actorRole: "owner" }).allowed, false);
});
