import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("../../../docs/20261205220000_require_aal2_blump_assistant_rpcs.sql", import.meta.url), "utf8");
const edge = await readFile(new URL("../../../supabase/functions/central-assistant/index.ts", import.meta.url), "utf8");
const claimInvite = await readFile(new URL("../../../supabase/functions/claim-owner-invite/index.ts", import.meta.url), "utf8");

test("review SQL has three syntactically terminated function definitions", () => {
  assert.equal((sql.match(/\\$function\\$;/g) || []).length, 3);
  assert.match(sql, /COMMIT;\\s*$/i);
});

test("all owner assistant RPCs independently require AAL2", () => {
  for (const fn of ["append_blump_assistant_messages", "get_blump_agent_prompt", "get_or_create_blump_assistant_conversation"]) {
    const start = sql.indexOf("CREATE OR REPLACE FUNCTION public." + fn);
    assert.notEqual(start, -1, fn + " definition exists");
    const next = sql.indexOf("CREATE OR REPLACE FUNCTION public.", start + 1);
    const section = sql.slice(start, next === -1 ? sql.length : next);
    assert.ok(section.includes("coalesce(auth.jwt() ->> 'aal', '') <> 'aal2'"), fn + " must reject non-AAL2 sessions");
  }
});

test("central assistant Edge Function rejects non-AAL2 sessions", () => {
  assert.ok(edge.includes('return claims?.aal === "aal2";'));
  assert.ok(edge.includes("if (!hasAal2(token))"));
  assert.ok(edge.includes("OWNER_MFA_REQUIRED"));
});

test("owner invite claim requires AAL2 before using service-role RPC", () => {
  assert.ok(claimInvite.includes('return claims?.aal === "aal2";'));
  const guard = claimInvite.indexOf("if (!hasAal2(token))");
  const privilegedCall = claimInvite.indexOf('adminClient.schema("blump_private").rpc("claim_owner_invite"');
  assert.ok(guard >= 0, "AAL2 guard exists");
  assert.ok(privilegedCall > guard, "AAL2 guard runs before the service-role claim RPC");
});
