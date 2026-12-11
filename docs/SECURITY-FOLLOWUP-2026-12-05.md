# CENTRAL BLUMP — security follow-up

Audit date: 2026-12-05  
Scope: read-only review of the active Supabase project, deployed Edge Functions, and PR #8. No database writes, migrations, secret reads, storage writes, agent activation, or deployments were performed.

## Verified live state

- Supabase project `central-blump` (`mudinaanjnmzsnqeqfvo`) is `ACTIVE_HEALTHY`, PostgreSQL 17, region `eu-west-3`.
- Nine migrations are recorded, including the agent schema, OWNER invite flow, assistant chat, Blomp Vault storage, and sub-agent metadata.
- Edge Functions `central-assistant` (v3), `blomp-storage-manager` (v1), and `claim-owner-invite` (v3) are ACTIVE and require JWT verification.
- Seven agents and seven assistants exist; all are still `planned`.
- `owner_memberships` contains zero rows; there is no active OWNER membership.
- `storage_accounts` contains zero Blomp accounts. No real Blomp connection or encrypted round-trip has been verified.
- Storage writes and AI-memory writes are designed to remain disabled until every namespace has a verified route.

## Positive security controls observed

- The private application tables have RLS enabled and no client table grants were found in the prior live audit.
- Vault helper functions `read_storage_secret` and `store_storage_secret`, plus `claim_owner_invite`, are SECURITY DEFINER but their observed EXECUTE ACL is restricted to `postgres` and `service_role`; no `anon` or `authenticated` grant was present.
- The Blomp Edge Function validates the user JWT, checks active OWNER membership, requires AAL2, keeps service-role access server-side, encrypts object payloads with AES-GCM, and refuses route assignment until a round-trip verification timestamp exists.
- The agent runtime in PR #8 is fail-closed: it validates the agent/capability/idempotency key and refuses execution without explicit OWNER approval and a durable queue adapter.

## Findings requiring follow-up

### P1 — Blomp audit writes are not fail-closed

In the deployed `blomp-storage-manager` function, the shared `audit()` helper logs an error if insertion into `blump_private.audit_events` fails but does not stop the caller. Several state-changing operations then return success even though the audit record may be missing. This violates the intended audit invariant.

Required remediation:
1. Make storage mutations and audit insertion atomic in database-side transactions/RPCs where possible.
2. If an audit write cannot be guaranteed, do not report the mutation as fully successful; return a clear failure/indeterminate state and reconcile the resource state.
3. Add tests for audit-table outage, partial failure, and retry/idempotency.
4. Do not deploy the remediation until the Edge Function tests and OWNER/AAL2 checks pass.

### P1 — Durable task queue is still absent

The live `blump_private.tasks` table currently has only its base fields and status/priority checks. It has no idempotency key, attempt limits, availability timestamp, lease owner/expiry, or approval foreign key. No atomic claim/heartbeat/complete/fail worker RPC exists.

Required remediation is described in `AGENT-RUNTIME-ARCHITECTURE.md`: additive schema migration, atomic claims with row locks, lease ownership, bounded retries, approval bound to the exact task/action/payload digest, and append-only audit events. Keep workers disabled until concurrency and failure-recovery tests pass.

### P1 — OWNER onboarding is a hard blocker

The live OWNER membership table is empty. The assistant and storage Edge Functions correctly reject requests without an active OWNER. Complete the intended email-bound invitation claim flow, then verify the exact OWNER identity and AAL2 session before enabling OWNER operations. Do not insert or promote a membership manually as a shortcut.

### P2 — SECURITY DEFINER RPC lint warnings need a deliberate least-privilege review

Supabase currently reports five public SECURITY DEFINER functions executable by `authenticated`: `append_blump_assistant_messages`, `get_blump_agent_prompt`, `get_or_create_blump_assistant_conversation`, `is_blump_owner`, and `request_blump_owner_access`.

The inspected definitions use an empty search_path and enforce OWNER checks for privileged conversation/prompt operations. `request_blump_owner_access` only creates an `invited` membership, not an active one. This is not evidence of an OWNER bypass, but the public RPC surface should be minimized. Review whether helper calls can be moved behind server-only functions or have direct EXECUTE revoked without breaking the authenticated chat flow; add positive and negative authorization tests before changing grants.

### P2 — CI status for the current PR head was not returned

PR #8 is still open and draft. The commit-status query returned no status entries for its current head SHA. A previous CI success must not be treated as proof that the current head passed. Re-run or verify CI on the exact head before requesting review or merging.

## Safe next sequence

1. Complete OWNER invitation claim and verify AAL2, without exposing credentials in chat.
2. Fix the Blomp audit atomicity/fail-closed behavior and test it in a non-production environment.
3. Add and test the durable queue migration in an isolated database branch.
4. Add integration tests for concurrent claims, duplicate keys, expired leases, approval mismatch/expiry, retries, audit failure, and unauthorized actors.
5. Re-run Supabase security/performance/health advisors and CI on the exact PR head.
6. Only after explicit verification, consider enabling one read-only agent. Keep all write, delete, backup-restore, sharing, and credential operations behind explicit OWNER approval.

No production migration, worker activation, Blomp account connection, or deployment is authorized by this audit.
