import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const configured = Boolean(supabaseUrl && serviceRoleKey);

test("PostgreSQL atomically permits exactly one of two concurrent claims for the same nonce", {
  skip: !configured && "requires disposable Supabase test project credentials"
}, async () => {
  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const nonce = randomUUID();
  const nonceSha256 = createHash("sha256").update(nonce).digest("hex");
  const signatureKid = `concurrency-${randomUUID().replaceAll("-", "")}`.slice(0, 64);
  const expiresAt = new Date(Date.now() + 60_000).toISOString();

  const claim = () => client.rpc("claim_blomp_gateway_nonce", {
    p_source_system: "CASH_ZONE",
    p_signature_kid: signatureKid,
    p_nonce_sha256: nonceSha256,
    p_expires_at: expiresAt
  });

  const results = await Promise.all([claim(), claim()]);
  assert.deepEqual(results.map(result => result.error), [null, null]);
  assert.deepEqual(results.map(result => result.data).sort(), [false, true]);
});
