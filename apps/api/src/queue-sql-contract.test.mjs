import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sqlUrl = new URL("../../../docs/20261205200000_agent_queue_review_draft.sql", import.meta.url);
const sql = readFileSync(sqlUrl, "utf8");
const failFunction = sql.match(/create or replace function public\.fail_blump_task[\s\S]*?end; \$\$;/i)?.[0];

test("fail_blump_task rejects missing and mismatched lease ownership", () => {
  assert.ok(failFunction, "fail_blump_task SQL definition must exist");
  assert.match(failFunction, /v_task\.lease_owner is distinct from p_worker_id/i);
  assert.match(failFunction, /v_task\.lease_expires_at is null/i);
  assert.match(failFunction, /v_task\.lease_expires_at\s*<=\s*now\(\)/i);
});
