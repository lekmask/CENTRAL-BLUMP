import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("../../../supabase/migrations/20261210062000_require_aal2_blump_assistant_rpcs.sql", import.meta.url), "utf8");
const edge = await readFile(new URL("../../../supabase/functions/central-assistant/index.ts", import.meta.url), "utf8");
const claimInvite = await readFile(new URL("../../../supabase/functions/claim-owner-invite/index.ts", import.meta.url), "utf8");

test("migration has three terminated AAL2-protected RPC definitions", () => {
  assert.equal((sql.match(/\$function\$;/g) || []).length, 3);
  assert.match(sql, /COMMIT;\s*$/i);
  for (const fn of ["append_blump_assistant_messages", "get_blump_agent_prompt", "get_or_create_blump_assistant_conversation"]) {
    const start = sql.indexOf("CREATE OR REPLACE FUNCTION public." + fn);
    assert.notEqual(start, -1, fn + " definition exists");
    const next = sql.indexOf("CREATE OR REPLACE FUNCTION public.", start + 1);
    const section = sql.slice(start, next === -1 ? sql.length : next);
    assert.ok(section.includes("coalesce(auth.jwt() ->> 'aal', '') <> 'aal2'"), fn + " rejects non-AAL2");
  }
});

test("central assistant validates the user before enforcing AAL2 and calling OWNER RPCs", () => {
  const auth = edge.indexOf("auth.getUser(token)");
  const aal2 = edge.indexOf("if (!hasAal2(token))");
  const ownerRpc = edge.indexOf('userClient.rpc("is_blump_owner")');
  assert.ok(auth >= 0 && aal2 > auth && ownerRpc > aal2);
  assert.ok(edge.includes("OWNER_MFA_REQUIRED"));
});

test("owner invite enforces AAL2 before the service-role claim RPC", () => {
  const auth = claimInvite.indexOf("authClient.auth.getUser(token)");
  const aal2 = claimInvite.indexOf("if (!hasAal2(token))");
  const privilegedCall = claimInvite.indexOf('adminClient.schema("blump_private").rpc("claim_owner_invite"');
  assert.ok(auth >= 0 && aal2 > auth && privilegedCall > aal2);
  assert.ok(claimInvite.includes("OWNER_MFA_REQUIRED"));
});
