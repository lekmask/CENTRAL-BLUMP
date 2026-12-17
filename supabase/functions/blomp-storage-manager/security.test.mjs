import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./index.ts", import.meta.url), "utf8");
const policySql = await readFile(new URL("../../../docs/20261205230000_blomp_storage_policy_rpc_draft.sql", import.meta.url), "utf8");

test("Blomp manager fails closed when the append-only audit RPC fails", () => {
  assert.match(source, /requireDbSuccess\(admin\.rpc\("append_storage_audit_event"/);
  assert.doesNotMatch(source, /admin\.from\("audit_events"\)/);
  assert.doesNotMatch(source, /if \(error\) console\.error\("CENTRAL BLUMP storage audit write failed\."/);
});

test("storage policy reads and writes use narrowly scoped RPCs", () => {
  assert.match(source, /admin\.rpc\("get_storage_policy"\)/);
  assert.match(source, /admin\.rpc\("set_storage_policy"/);
  assert.doesNotMatch(source, /admin\.from\("owner_settings"\)/);
});

test("private policy and audit RPCs are executable only by service_role", () => {
  for (const signature of [
    "blump_private.get_storage_policy()",
    "blump_private.set_storage_policy(boolean, boolean)",
    "blump_private.append_storage_audit_event(uuid, text, uuid, jsonb)"
  ]) {
    const escaped = signature.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(policySql, new RegExp(`revoke all on function ${escaped} from public, anon, authenticated`));
    assert.match(policySql, new RegExp(`grant execute on function ${escaped} to service_role`));
  }
  assert.doesNotMatch(policySql, /grant\s+(?:select|insert|update|delete|all)\s+on\s+(?:table\s+)?blump_private\.(?:owner_settings|audit_events)/i);
});

test("audit RPC validates service role, actor identity, event allowlist and payload size", () => {
  assert.match(policySql, /coalesce\(auth\.role\(\), ''\) <> 'service_role'/);
  assert.match(policySql, /p_actor_id is null/);
  assert.match(policySql, /p_event_type = any\(v_allowed_events\)/);
  assert.match(policySql, /octet_length\(p_details::text\) > 8192/);
});

test("Blomp manager has no unchecked direct database mutations", () => {
  assert.doesNotMatch(source, /^\s*await admin\.from\([^\n]+\)\.(insert|update|upsert|delete)/m);
});

test("disable action closes writes before disabling account and deleting routes", () => {
  const block = source.slice(source.indexOf('if (action === "disable")'), source.indexOf('const resolved = await resolveAccount'));
  assert.ok(block.indexOf("STORAGE_POLICY_DISABLE_FAILED") < block.indexOf("STORAGE_DISABLE_FAILED"));
  assert.ok(block.indexOf("STORAGE_DISABLE_FAILED") < block.indexOf("STORAGE_ROUTE_DELETE_FAILED"));
});

test("route changes disable writes before replacing the route", () => {
  const block = source.slice(source.indexOf('if (action === "set-route")'), source.indexOf('if (action === "set-writes")'));
  assert.ok(block.indexOf("STORAGE_POLICY_DISABLE_FAILED") < block.indexOf("STORAGE_ROUTE_UPDATE_FAILED"));
});
