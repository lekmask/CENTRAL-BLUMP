# CENTRAL BLUMP — finalisation checkpoint (2026-12-05)

## Work completed in the working branch

- Preserved PR #8 as a draft; no merge or deployment was performed.
- Added a live security follow-up report: `docs/SECURITY-FOLLOWUP-2026-12-05.md`.
- Added an additive durable-queue SQL review draft: `docs/20261205200000_agent_queue_review_draft.sql`.
- The queue draft defines task idempotency, bounded attempts, delayed retries, worker leases, atomic row-lock claims, task-bound OWNER approvals, AAL2 checks, and audit writes in the same database transaction as state changes.
- Corrected the claim query ordering to PostgreSQL's `ORDER BY ... LIMIT ... FOR UPDATE SKIP LOCKED` form.
- Kept the draft under `docs/`, not `supabase/migrations/`, so it cannot be picked up accidentally by a normal migration push.

## Live checks

- Supabase `central-blump` is ACTIVE_HEALTHY.
- Seven agents and seven assistants are registered; all agents remain `planned`.
- One OWNER invitation is pending and unclaimed; there is no active OWNER membership.
- No Blomp storage account is registered.
- Five SECURITY DEFINER functions remain callable by `authenticated`; their definitions and current OWNER checks need a focused least-privilege review.
- The deployed `blomp-storage-manager` function is active (v1), but its deployed source is not present in the GitHub branch. Its audit helper only logs audit-write errors and continues; some state-changing DB calls also ignore returned errors. This needs a tracked source import, fail-closed remediation, and tests before redeployment.

## CI / repository status

- GitHub Actions run 36 completed successfully on commit `83aa3283274e39bdeb97d94922fff32c02c7c51e`: unit tests, Deno type-check for the existing Edge Functions, and web build all passed.
- The current branch head is `3dd54b4f951daef25ffc7d56958ed784fc512d0b`; the later commits only changed documentation/SQL draft content. No CI run or SQL parser/database execution has yet verified the current head's SQL draft.
- PR #8 remains open and draft. GitHub currently reports it as not mergeable; do not merge until the reason is inspected and resolved.

## OWNER onboarding — user action required

The existing `AssistantPanel.jsx` already contains the safe flow:
1. Open the CENTRAL BLUMP app and select **Discussion IA**.
2. Enter the email address that received the OWNER invitation.
3. Open the sign-in link from that mailbox on the same device.
4. Once signed in, choose **Récupérer l’invitation OWNER**.
5. The app calls the deployed `claim-owner-invite` function and verifies the OWNER role again.

The invitation claim must happen through the user's authenticated session. Do not manually insert or promote an OWNER membership, and do not share passwords or tokens in chat.

## Remaining hard blockers — not safe to bypass

1. User must claim the pending email-bound OWNER invite and establish AAL2.
2. Create/obtain a disposable Supabase development branch only after reviewing any quoted hourly cost; test the SQL draft there, fix every error, and run security/performance/health advisors.
3. Import the deployed Blomp function source into GitHub, make audit failure stop success responses, check every state-changing DB error, and test partial failures. Then deploy only after tests and OWNER/AAL2 checks.
4. Configure Blomp credentials through the OWNER UI, then verify connection and encrypted upload/read/decrypt/delete round-trip. No credentials belong in Git or chat.
5. Implement a worker adapter and scheduler that call the queue RPCs; add concurrency, duplicate-key, lease-expiry, approval-mismatch, retry, and audit-failure integration tests.
6. Verify the AI provider configuration and enforce the agreed zero-spend limits before enabling AI execution.
7. Only then enable a single read-only agent for a supervised end-to-end test. Keep writes, deletes, sharing, restore, and credential operations behind explicit OWNER approval.

No production migration, worker activation, Blomp account connection, OWNER promotion, PR merge, or deployment was performed.
