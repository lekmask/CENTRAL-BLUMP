# CENTRAL BLUMP — queue draft guard review

Review date: 2026-12-05  
Scope: static review of the un-applied SQL queue draft. No Supabase connection, SQL execution, migration, production write, worker activation, or deployment was performed.

## Findings corrected in this review branch

### P1 — Caller-controlled approval exemption

The original enqueue RPC accepted `p_requires_owner_approval=false` and created a task directly in `queued`. That made the per-task approval gate caller-controlled, even though the RPC required an authenticated OWNER/AAL2 session.

Correction in the review draft: reject every value except TRUE (`IS DISTINCT FROM TRUE`). Every task created through this RPC now enters `waiting_approval` and receives a task-bound approval row. The argument is retained for signature compatibility but cannot disable approval.

### P1 — Planned or paused agents could be queued/executed

The original enqueue RPC accepted agent statuses `planned` and `active`; the claim RPC did not recheck agent status. A task could therefore be queued for a not-yet-activated agent, or claimed after an agent was paused.

Correction in the review draft:
- enqueue requires `agents.status='active'`;
- enqueue also requires `agents.permissions` to contain the exact requested action;
- claim rechecks both `status='active'` and the current action capability grant at claim time, so revoking a grant after enqueue prevents execution.

Current live audit reports all seven agents are `planned`, so this guard intentionally prevents any new task from being enqueued until an authorized OWNER explicitly activates an agent through the approved workflow. This branch does not activate any agent.

## Regression checks

Added a Node static-contract test that checks the SQL draft contains both approval and agent-state guards, and that worker RPC grants remain service-role-only. This is a source-level regression check, not a substitute for PostgreSQL execution.

## Remaining blockers before any migration can be considered

1. Test the draft against a disposable Supabase branch or local PostgreSQL/Supabase environment.
2. Verify existing constraints, function ACLs, schema ownership, and Supabase advisor output.
3. Add database integration tests for concurrent claims, duplicate idempotency keys, lease expiry/reclaim, approval mismatch/expiry, retries, and audit-write rollback.
4. Implement and test a worker adapter that enforces lease ownership on heartbeat/complete/fail.
5. Resolve OWNER invitation claim and AAL2 setup before any OWNER-only operation.
6. Keep the migration in `docs/` until review and isolated execution succeed.

No migration was applied. No production data, wallet, secrets, account, agent status, or storage resource was changed.
