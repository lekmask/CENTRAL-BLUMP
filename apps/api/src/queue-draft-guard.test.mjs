import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("../../../docs/20261205200000_agent_queue_review_draft.sql", import.meta.url), "utf8");

test("queue draft refuses any caller-supplied approval exemption", () => {
  assert.match(sql, /p_requires_owner_approval is distinct from true/);
  assert.match(sql, /case when p_requires_owner_approval then 'waiting_approval' else 'queued' end/);
});

test("enqueue accepts only agents explicitly marked active", () => {
  assert.match(sql, /where a\.slug=p_agent_slug\s+and a\.status='active'/);
  assert.doesNotMatch(sql, /a\.status in \('planned','active'\)/);
});

test("claim rechecks active agent status at execution time", () => {
  assert.match(sql, /join blump_private\.agents a\s+on a\.id=t\.agent_id\s+and a\.status='active'/);
});

test("worker-only RPCs remain unavailable to authenticated clients", () => {
  for (const fn of ["claim_blump_task", "heartbeat_blump_task", "complete_blump_task", "fail_blump_task"]) {
    assert.match(sql, new RegExp(`revoke all on function public\\.${fn}\\([^;]+ from public,anon,authenticated;`));
    assert.match(sql, new RegExp(`grant execute on function public\\.${fn}\\([^;]+ to service_role;`));
  }
});

test("enqueue requires an explicit database capability grant", () => {
  assert.match(sql, /a\.permissions @> jsonb_build_array\(p_action\)/);
});

test("claim rechecks the capability grant after enqueue", () => {
  assert.match(sql, /a\.permissions @> jsonb_build_array\(t\.action\)/);
});

test("claim reaper recovers running tasks with missing or expired leases", () => {
  assert.match(sql, /t\.status='running'\s+and\s+\(t\.lease_expires_at is null or t\.lease_expires_at<=v_now\)/);
});

test("worker failure rejects missing or mismatched lease ownership", () => {
  assert.match(sql, /v_task\.lease_owner is distinct from p_worker_id or v_task\.lease_expires_at is null or v_task\.lease_expires_at<=now\(\)/);
});

test("approved tasks remain claimable after the pending approval deadline", () => {
  const claim = sql.slice(sql.indexOf("create or replace function public.claim_blump_task"));
  assert.match(claim, /oa\.status='approved' and oa\.decided_at is not null and oa\.approver_user_id is not null and oa\.payload_sha256=t\.payload_sha256/);
  assert.doesNotMatch(claim, /oa\.expires_at>v_now/);
});

test("expired pending approvals are marked expired and their waiting tasks are cancelled", () => {
  const claim = sql.slice(sql.indexOf("create or replace function public.claim_blump_task"));
  assert.match(claim, /update blump_private\.owner_approvals oa\s+set status='expired'/);
  assert.match(claim, /update blump_private\.tasks t\s+set status='cancelled',completed_at=v_now,error='approval_expired'/);
});
