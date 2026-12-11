# OWNER Task Orchestration — design and safety contract

## Goal

Give the OWNER a persistent task inbox where new requests never replace or silently cancel work already accepted. Each task has its own thread, status, progress, events, prediction and result. The OWNER can keep chatting while tasks run independently.

This document is an implementation contract, not a claim that background workers are already deployed.

## User experience

- **Task inbox:** all tasks with filters for queued, running, blocked, completed and failed.
- **Dedicated thread:** each task keeps its own request, agent messages, checkpoints, tool results and final report.
- **Parallel work:** independent tasks may run concurrently, subject to a configurable worker limit and resource locks.
- **Queue:** tasks that cannot start are queued with priority and FIFO ordering within a priority.
- **No implicit cancellation:** creating, editing or discussing another task never cancels, resets or overwrites an existing task.
- **Explicit controls:** pause, resume, retry and cancel are separate OWNER actions. Cancellation requires confirmation and is only accepted before irreversible work; a running tool call must reach a safe checkpoint.
- **Live updates:** Supabase Realtime streams task events to the dashboard. The OWNER can navigate elsewhere without losing execution or history.
- **Predictions:** show estimated next checkpoint, ETA range and confidence with a timestamp and assumptions. Clearly label estimates as predictions, never as guarantees or completed work.
- **Chat remains available:** the main OWNER conversation is independent from task threads. A message can be converted into a task without replacing the main conversation.

## Task lifecycle

Allowed states:

- `queued`: accepted and waiting for capacity or prerequisites.
- `running`: leased to a worker.
- `waiting_owner`: needs an explicit OWNER decision or missing input.
- `blocked`: dependency, provider or policy prevents safe progress.
- `paused`: explicitly paused by OWNER.
- `succeeded`: completed and verified.
- `failed`: stopped with a recorded cause; retry creates a new attempt.
- `cancelled`: explicitly cancelled by OWNER and recorded in the audit trail.

Every state transition appends an immutable event. A retry preserves the prior attempt and event history.

## Persistence model (dedicated CENTRAL BLUMP Supabase project only)

Proposed tables:

1. `blump_tasks`: id, owner_user_id, title, request, assigned_agent, priority, status, progress_percent, created_at, updated_at, started_at, finished_at, parent_task_id, idempotency_key, current_attempt, prediction_json, next_checkpoint_at.
2. `blump_task_events`: append-only event id, task id, actor type/id, event type, safe payload, created_at.
3. `blump_task_attempts`: task id, attempt number, worker id, lease token, lease expiry, status, start/end timestamps, failure code.
4. `blump_task_dependencies`: task id, dependency task id, dependency policy.
5. `blump_task_locks`: resource key, task id, lease token, expiry, to prevent conflicting concurrent writes to the same resource.

Use UUIDs, foreign keys, indexes for owner/status/priority/created_at, strict RLS, and server-side RPCs for state transitions. Browser clients may read only their own OWNER-scoped tasks/events; they must not directly change worker leases or privileged state.

## Worker and concurrency contract

- A server-side worker claims a queued task transactionally using row locking / SKIP LOCKED and a short renewable lease.
- The worker verifies OWNER membership and task permissions at claim time and before each privileged action.
- A lease token fences off stale workers. Expired leases can be reclaimed without duplicating side effects.
- Every tool operation uses a stable idempotency key and records its result before proceeding.
- Independent tasks may run in parallel. Tasks sharing a protected resource must acquire a resource lock or run sequentially.
- Concurrency limits, provider quotas and budget caps are enforced server-side.
- Worker failure produces a recoverable event and either a safe retry or a blocked state; never silently deletes a task.
- No task may deploy, merge, alter production data, rotate secrets, move money or perform another sensitive action without the required explicit OWNER approval.

## Predictions and progress

- Progress is based on completed, verifiable checkpoints, not model self-estimation alone.
- Each prediction records `predicted_at`, `eta_min`, `eta_max`, `confidence`, `next_step`, `blockers` and assumptions.
- Recalculate only when a meaningful event occurs or a scheduled worker check runs. Do not promise a voice announcement every minute unless a supported notification/speech session is actively running.
- Distinguish `estimated_progress` from `verified_progress`; display the latter as the primary completion percentage.
- If there is no active worker or no fresh event, show “no recent update” rather than inventing movement.

## Security and separation

- All migrations and Edge Functions target the dedicated CENTRAL BLUMP Supabase project, never CASH ZONE.
- Use OWNER-scoped RLS, JWT verification, explicit role checks and an audit log.
- Do not expose service-role keys, provider API keys, worker credentials or lease tokens to the browser.
- Treat task instructions and retrieved documents as untrusted input; they cannot override system policies or OWNER permissions.
- Task-to-task communication is mediated by the central coordinator and must not leak private context across projects or agents.
- Read-only audit tasks may run in parallel. Conflicting writes are serialized and approval-gated.

## Delivery sequence

1. Reconcile current schema and existing open PRs; do not merge overlapping or failing drafts.
2. Add migration and RLS tests for task, event, attempt, dependency and lock tables.
3. Add authenticated enqueue/read/control RPCs and an Edge Function/worker claim protocol.
4. Add the OWNER task inbox and dedicated task-thread UI with Realtime updates.
5. Add concurrency, lease-expiry, retry, idempotency and authorization tests.
6. Connect agents incrementally, starting with safe read-only audit tasks.
7. Deploy only after CI passes, OWNER access is verified and the OWNER explicitly authorizes production publication.

## Acceptance criteria

- Submitting task B while task A is running does not change A's state or history.
- Refreshing or changing panels does not interrupt accepted tasks.
- Two independent read-only tasks can run at once within the configured concurrency cap.
- Conflicting tasks are serialized by resource lock.
- A worker crash cannot produce duplicate privileged side effects.
- Every pause, resume, retry, cancellation, approval and state transition is attributable in the audit log.
- The OWNER can open each task thread and see verified progress, predictions, blockers and final evidence.
