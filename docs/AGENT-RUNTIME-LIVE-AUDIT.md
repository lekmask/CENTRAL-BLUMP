# CENTRAL BLUMP — live database audit for agent runtime

Audit date: 2026-12-05. Read-only inspection of Supabase project `central-blump` (`mudinaanjnmzsnqeqfvo`, eu-west-3, PostgreSQL 17). No SQL writes or migrations were executed.

## Existing objects

The private schema already contains:
- `blump_private.agents`: 7 rows; status values include planned/active/paused/error; `permissions` is JSONB and currently defaults to an empty array.
- `blump_private.agent_assistants`: 7 rows; each has an agent foreign key and a planned/active/paused/error status.
- `blump_private.tasks`: 0 rows; states queued/running/waiting_approval/succeeded/failed/cancelled; priority and requested_by are present.
- `blump_private.owner_approvals`: 0 rows; pending/approved/rejected/expired/cancelled.
- `blump_private.audit_events`: existing append-style event records.
- `blump_private.owner_memberships`: OWNER membership table.
- `public.blump_assistant_conversations` and `public.blump_assistant_messages`: existing user-scoped assistant chat.

## Security observations

- RLS is enabled on all five inspected private tables (agents, assistants, tasks, approvals, audit events).
- The inspected `pg_policies` query returned no policies for those five tables.
- The inspected table grants show only `postgres`; no `anon` or `authenticated` table grants were found. This is a private server-side access model in the inspected state. Do not add client grants merely to make the dashboard work.
- The existing public `get_blump_agent_prompt(text)` function is SECURITY DEFINER with an empty search_path and checks `public.is_blump_owner()` before returning an agent or assistant prompt.
- No task-claim, worker-lease, retry, or agent-execution RPC was found in the inspected function search.

## Why the existing task table is not yet a safe worker queue

The current task row has no idempotency key, attempt counter, maximum retry count, lease owner, lease expiry, availability timestamp, or approval foreign key. Its `task_type` field also differs from the runtime core's normalized `action` field. The current approval table has a status and approver but is not linked to tasks. These gaps prevent safe atomic claims, crash recovery, deduplication, and verifiable OWNER approval.

## Required next database increment (not applied)

Prepare a reviewed migration that:
1. Extends tasks with a unique idempotency key, bounded attempt counters, next-available timestamp, worker lease owner/expiry, approval requirement and an optional FK to owner_approvals.
2. Adds atomic server-only claim/heartbeat/complete/fail RPCs using row locking and lease ownership checks; reclaim expired leases and cap retries.
3. Requires an active OWNER membership and fresh AAL2 for approval decisions; bind approval to exact task/action/payload digest, approver, expiry and decision time.
4. Appends audit events for creation, approval/rejection, claim, retry, completion, failure and cancellation. The worker must fail closed if audit persistence fails.
5. Keeps tables in the private schema with RLS enabled and no client grants. Restrict execution of worker RPCs to service_role; expose OWNER operations only through authenticated Edge Functions that verify the JWT, OWNER membership and AAL2 before using a server-side client.
6. Adds integration tests for concurrent claims, duplicate idempotency keys, lease expiry/reclaim, approval mismatch/expiry, unauthorized actors, retries, audit failure and payload limits.

No production schema change is authorized by this audit. The next migration must be reviewed, tested against a disposable environment, and run through Supabase advisors before any production application.
