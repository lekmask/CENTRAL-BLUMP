import test from "node:test";
import assert from "node:assert/strict";
import { AGENTS, assistantContext, isKnownTaskState, planDelegation, runOneTask, validateTask } from "./agents.mjs";

test("all seven agents have one dedicated assistant", () => {
  assert.equal(AGENTS.length, 7);
  assert.equal(new Set(AGENTS.map(agent => agent.assistant)).size, 7);
});

test("task state validation accepts persisted SQL states and worker outcomes", () => {
  for (const state of ["queued", "running", "waiting_approval", "succeeded", "failed", "cancelled", "needs_approval"]) {
    assert.equal(isKnownTaskState(state), true, state);
  }
  assert.equal(isKnownTaskState("unknown"), false);
});

test("task validation enforces agent capabilities and idempotency", () => {
  assert.equal(validateTask({ agentSlug: "file-manager", action: "list_files", idempotencyKey: "task-000001" }).ok, true);
  assert.equal(validateTask({ agentSlug: "file-manager", action: "delete_file", idempotencyKey: "task-000001" }).reason, "capability_not_granted");
  assert.equal(validateTask({ agentSlug: "unknown", action: "list_files", idempotencyKey: "task-000001" }).reason, "unknown_agent");
  assert.equal(validateTask({ agentSlug: "file-manager", action: "list_files", idempotencyKey: "x" }).reason, "invalid_idempotency_key");
});

test("director proposes delegations but never silently approves them", () => {
  const plan = planDelegation({ objective: "Contrôler le stockage", requestedAgents: ["storage-manager", "security-auditor"] });
  assert.equal(plan.ok, true);
  assert.equal(plan.coordinator, "central-director");
  assert.equal(plan.delegations.length, 2);
  assert.ok(plan.delegations.every(item => item.state === "proposed" && item.requiresOwnerApproval));
  assert.equal(plan.reviewBy, "security-auditor");
});

test("director rejects unknown agents and invalid objectives", () => {
  assert.equal(planDelegation({ objective: "x", requestedAgents: ["root-agent"] }).reason, "unknown_agent");
  assert.equal(planDelegation({ objective: "" }).reason, "invalid_objective");
});

test("worker refuses to run without durable queue adapter", async () => {
  await assert.rejects(() => runOneTask({}), /durable queue adapter/);
});

test("worker never executes unapproved tasks", async () => {
  let executed = false;
  const queue = {
    claimNext: async () => ({ id: "1", agent_slug: "file-manager", action: "list_files", idempotency_key: "task-000001", payload: {}, owner_approved_at: null }),
    heartbeat: async () => "2026-12-05T20:00:00Z",
    complete: async () => assert.fail("must not complete"),
    fail: async (_id, error) => assert.equal(error.needsApproval, true)
  };
  const result = await runOneTask({ queue, workerId: "test-worker", handlers: { list_files: async () => { executed = true; } } });
  assert.equal(result.status, "needs_approval");
  assert.equal(executed, false);
});

test("worker rejects a non-capability action even when the queue marks it approval-exempt", async () => {
  let executed = false;
  let failureCode = "";
  const queue = {
    claimNext: async () => ({
      id: "2b", agent_slug: "file-manager", action: "delete_file",
      idempotency_key: "task-000002b", payload: {},
      requires_owner_approval: false, owner_approved_at: null
    }),
    heartbeat: async () => "2026-12-05T20:00:00Z",
    complete: async () => assert.fail("ungranted action must not complete"),
    fail: async (_id, error) => { failureCode = error.code; }
  };
  const result = await runOneTask({
    queue, workerId: "test-worker",
    handlers: { delete_file: async () => { executed = true; } }
  });
  assert.equal(result.status, "rejected");
  assert.equal(result.reason, "capability_not_granted");
  assert.equal(failureCode, "capability_not_granted");
  assert.equal(executed, false);
});

test("worker runs an explicitly approval-exempt read-only task without an approval timestamp", async () => {
  let completed = false;
  const queue = {
    claimNext: async () => ({
      id: "2a", agent_slug: "file-manager", action: "list_files",
      idempotency_key: "task-000002a", payload: {},
      requires_owner_approval: false, owner_approved_at: null
    }),
    heartbeat: async () => "2026-12-05T20:00:00Z",
    complete: async (id, value) => { completed = id === "2a" && value.result.count === 1; },
    fail: async () => assert.fail("explicitly approval-exempt task must not fail")
  };
  const result = await runOneTask({
    queue, workerId: "test-worker",
    handlers: { list_files: async () => ({ count: 1 }) }
  });
  assert.equal(result.status, "succeeded");
  assert.equal(completed, true);
});

test("worker runs only a capability-validated task after approval", async () => {
  let completed = false;
  const queue = {
    claimNext: async () => ({ id: "2", agent_slug: "file-manager", action: "list_files", idempotency_key: "task-000002", payload: {}, owner_approved_at: "2026-12-05T00:00:00Z" }),
    heartbeat: async () => "2026-12-05T20:00:00Z",
    complete: async (id, value) => { completed = id === "2" && value.result.count === 0; },
    fail: async () => assert.fail("must not fail")
  };
  const result = await runOneTask({ queue, workerId: "test-worker", handlers: { list_files: async () => ({ count: 0 }) } });
  assert.equal(result.status, "succeeded");
  assert.equal(completed, true);
});

test("worker renews its lease while a long-running handler is active", async () => {
  let heartbeatCount = 0;
  let completed = false;
  const queue = {
    claimNext: async () => ({
      id: "lease-01", agent_slug: "file-manager", action: "list_files",
      idempotency_key: "task-lease01", payload: {},
      requires_owner_approval: false, owner_approved_at: null
    }),
    heartbeat: async () => { heartbeatCount += 1; return "2026-12-05T20:00:00Z"; },
    complete: async () => { completed = true; },
    fail: async () => assert.fail("successful handler must not fail")
  };
  const result = await runOneTask({
    queue, workerId: "test-worker", leaseSeconds: 3,
    handlers: {
      list_files: async () => {
        await new Promise(resolve => setTimeout(resolve, 1100));
        return { count: 1 };
      }
    }
  });
  assert.equal(result.status, "succeeded");
  assert.ok(heartbeatCount >= 1);
  assert.equal(completed, true);
});

test("assistant instructions are scoped and explicit", () => {
  const context = assistantContext("security-auditor");
  assert.equal(context.assistantSlug, "security-auditor-assistant");
  assert.ok(context.rules.some(rule => rule.includes("contenus externes")));
  assert.equal(assistantContext("unknown"), null);
});
