# CENTRAL BLUMP — agent runtime core

## Purpose

This change introduces a testable, fail-closed orchestration core. It does **not** activate production agents or start a worker automatically.

## Roles

- **central-director**: turns an OWNER objective into proposed delegations; it cannot approve or execute its own proposals.
- **Specialist agents**: seven fixed identities, each paired with one dedicated assistant and a narrow capability allowlist.
- **security-auditor**: independent review role for proposed work and audit evidence.
- **Assistants**: scoped instruction/context providers; they do not receive credentials or privileged tools.

## Execution contract

`runOneTask` requires a durable queue adapter that implements atomic `claimNext`, lease-aware `complete`, and lease-aware `fail`. A volatile in-memory queue is deliberately not supplied. The worker validates the agent, capability, idempotency key and payload before dispatch. It refuses to execute unless `owner_approved_at` is present and a handler is explicitly registered.

The queue adapter still needs a database implementation with:
- atomic claim/lease semantics (e.g. PostgreSQL `FOR UPDATE SKIP LOCKED` inside a SECURITY DEFINER RPC);
- unique idempotency keys, bounded retries, lease expiry and dead-letter state;
- OWNER identity + AAL2 checks for approvals;
- append-only audit events for enqueue, claim, approval, execution, retry, failure and completion;
- RLS, least-privilege grants, payload size limits and retention rules.

## Production activation blockers

1. No queue schema/RPC has been connected to this core.
2. No worker deployment or scheduler exists.
3. No agent has been granted production permissions.
4. No real Blomp storage account is configured and round-trip verified.
5. The AI provider configuration and zero-spend limits have not been independently verified.

Do not set agent rows to `active`, enable writes, or deploy a worker until these blockers are resolved and the integration tests pass. No secrets belong in Git or chat.
