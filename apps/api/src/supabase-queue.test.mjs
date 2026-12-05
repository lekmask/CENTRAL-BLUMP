import test from "node:test";
import assert from "node:assert/strict";
import { createSupabaseQueueAdapter } from "./supabase-queue.mjs";

test("claimNext maps the SQL row to the worker task contract", async () => {
  const calls = [];
  const adapter = createSupabaseQueueAdapter({
    rpc: async (name, args) => {
      calls.push({ name, args });
      return { data: [{
        task_id: "task-12345678", agent_slug: "file-manager", action: "list_files",
        idempotency_key: "idem-12345678", payload: {}, requires_owner_approval: false,
        owner_approved_at: null, lease_expires_at: "2026-12-05T20:00:00Z", attempt_count: 1
      }], error: null };
    }
  });
  const task = await adapter.claimNext({ workerId: "worker-01", leaseSeconds: 45 });
  assert.equal(task.id, "task-12345678");
  assert.equal(task.requires_owner_approval, false);
  assert.deepEqual(calls[0], {
    name: "claim_blump_task",
    args: { p_worker_id: "worker-01", p_lease_seconds: 45 }
  });
});

test("claimNext returns null for an empty queue", async () => {
  const adapter = createSupabaseQueueAdapter({ rpc: async () => ({ data: [], error: null }) });
  assert.equal(await adapter.claimNext({ workerId: "worker-01" }), null);
});

test("complete and fail always bind operations to the worker that claimed the task", async () => {
  const calls = [];
  const adapter = createSupabaseQueueAdapter({
    rpc: async (name, args) => {
      calls.push({ name, args });
      if (name === "claim_blump_task") return { data: [{
        task_id: "task-12345678", agent_slug: "file-manager", action: "list_files",
        idempotency_key: "idem-12345678", payload: {}, requires_owner_approval: false,
        owner_approved_at: null
      }], error: null };
      if (name === "complete_blump_task") return { data: true, error: null };
      if (name === "fail_blump_task") return { data: "queued", error: null };
      return { data: null, error: null };
    }
  });
  await adapter.claimNext({ workerId: "worker-01" });
  assert.equal(await adapter.complete("task-12345678", { result: { count: 2 } }), true);
  await adapter.claimNext({ workerId: "worker-02" });
  assert.equal(await adapter.fail("task-12345678", { code: "transient", retryable: true }), "queued");
  assert.deepEqual(calls[1].args, {
    p_task_id: "task-12345678", p_worker_id: "worker-01", p_result: { count: 2 }
  });
  assert.deepEqual(calls[3].args, {
    p_task_id: "task-12345678", p_worker_id: "worker-02",
    p_error: "transient", p_retryable: true
  });
});

test("RPC errors fail closed and are never treated as successful queue operations", async () => {
  const adapter = createSupabaseQueueAdapter({
    rpc: async () => ({ data: null, error: { message: "denied" } })
  });
  await assert.rejects(() => adapter.claimNext({ workerId: "worker-01" }), /queue_rpc_failed:claim_blump_task/);
});

test("worker identity is mandatory when no task lease was recorded", async () => {
  const adapter = createSupabaseQueueAdapter({ rpc: async () => ({ data: true, error: null }) });
  await assert.rejects(() => adapter.complete("task-12345678", {}), /queue_worker_id_missing/);
});

test("heartbeat renews a claimed task lease with the claiming worker id", async () => {
  const calls = [];
  const adapter = createSupabaseQueueAdapter({
    rpc: async (name, args) => {
      calls.push({ name, args });
      if (name === "claim_blump_task") return { data: [{
        task_id: "task-87654321", agent_slug: "file-manager", action: "list_files",
        idempotency_key: "idem-87654321", payload: {}, requires_owner_approval: false,
        owner_approved_at: null
      }], error: null };
      return { data: "2026-12-05T20:01:00Z", error: null };
    }
  });
  await adapter.claimNext({ workerId: "worker-lease" });
  assert.equal(await adapter.heartbeat("task-87654321", undefined, 60), "2026-12-05T20:01:00Z");
  assert.deepEqual(calls[1], {
    name: "heartbeat_blump_task",
    args: { p_task_id: "task-87654321", p_worker_id: "worker-lease", p_lease_seconds: 60 }
  });
});

test("heartbeat rejects an empty lease renewal response", async () => {
  const adapter = createSupabaseQueueAdapter({
    rpc: async () => ({ data: null, error: null })
  });
  await assert.rejects(
    () => adapter.heartbeat("task-12345678", "worker-01", 60),
    /queue_heartbeat_not_confirmed/
  );
});
