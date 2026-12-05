/**
 * Server-only adapter for the CENTRAL BLUMP durable Supabase queue RPCs.
 * Pass a service-role Supabase client created only in a trusted server/worker.
 * Never expose this adapter or its client credentials to browser code.
 */
export function createSupabaseQueueAdapter(client) {
  if (!client || typeof client.rpc !== "function") {
    throw new TypeError("A trusted Supabase RPC client is required.");
  }

  const workerByTask = new Map();

  async function rpc(name, args) {
    const { data, error } = await client.rpc(name, args);
    if (error) {
      const failure = new Error(`queue_rpc_failed:${name}`);
      failure.cause = error;
      throw failure;
    }
    return data;
  }

  function workerFor(taskId, suppliedWorkerId) {
    const workerId = suppliedWorkerId || workerByTask.get(taskId);
    if (typeof workerId !== "string" || !workerId.trim()) {
      throw new Error("queue_worker_id_missing");
    }
    return workerId;
  }

  return Object.freeze({
    async claimNext({ workerId, leaseSeconds = 60 } = {}) {
      if (typeof workerId !== "string" || workerId.trim().length < 3) {
        throw new TypeError("workerId must contain at least 3 characters.");
      }
      const rows = await rpc("claim_blump_task", {
        p_worker_id: workerId,
        p_lease_seconds: leaseSeconds
      });
      const task = Array.isArray(rows) ? rows[0] : rows;
      if (!task) return null;
      if (typeof task.task_id !== "string" || !task.task_id) {
        throw new Error("queue_claim_invalid_response");
      }
      workerByTask.set(task.task_id, workerId);
      return { ...task, id: task.task_id };
    },

    async heartbeat(taskId, workerId, leaseSeconds = 60) {
      const renewedUntil = await rpc("heartbeat_blump_task", {
        p_task_id: taskId,
        p_worker_id: workerFor(taskId, workerId),
        p_lease_seconds: leaseSeconds
      });
      if (typeof renewedUntil !== "string" || !renewedUntil) {
        throw new Error("queue_heartbeat_not_confirmed");
      }
      return renewedUntil;
    },

    async complete(taskId, { result = {}, workerId } = {}) {
      const owner = workerFor(taskId, workerId);
      const completed = await rpc("complete_blump_task", {
        p_task_id: taskId,
        p_worker_id: owner,
        p_result: result
      });
      if (completed !== true) throw new Error("queue_complete_not_confirmed");
      workerByTask.delete(taskId);
      return true;
    },

    async fail(taskId, failure = {}) {
      const owner = workerFor(taskId, failure.workerId);
      const status = await rpc("fail_blump_task", {
        p_task_id: taskId,
        p_worker_id: owner,
        p_error: String(failure.code || failure.message || "execution_failed").slice(0, 500),
        p_retryable: failure.retryable === true
      });
      if (typeof status !== "string") throw new Error("queue_fail_not_confirmed");
      workerByTask.delete(taskId);
      return status;
    }
  });
}
