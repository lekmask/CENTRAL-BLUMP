import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { claimGatewayNonce } from "./replay-guard.mjs";

const now = Date.now();
const envelope = () => ({
  source_system: "CASH_ZONE",
  signature_kid: "cz-v1",
  nonce: "0123456789abcdef0123456789abcdef",
  created_at: new Date(now).toISOString(),
  expires_at: new Date(now + 60_000).toISOString()
});

test("claims a nonce using only its SHA-256 digest", async () => {
  let args;
  const result = await claimGatewayNonce(envelope(), async (name, input) => {
    args = { name, input };
    return { data: true, error: null };
  }, { now });
  assert.deepEqual(result, { ok: true });
  assert.equal(args.name, "claim_blomp_gateway_nonce");
  assert.equal(args.input.p_nonce_sha256,
    createHash("sha256").update("0123456789abcdef0123456789abcdef").digest("hex"));
  assert.equal(JSON.stringify(args).includes("0123456789abcdef0123456789abcdef"), false);
});

test("fails closed when the durable replay store is unavailable", async () => {
  assert.deepEqual(await claimGatewayNonce(envelope(), null, { now }),
    { ok: false, code: "REPLAY_STORE_UNAVAILABLE" });
  assert.deepEqual(await claimGatewayNonce(envelope(), async () => { throw new Error("offline"); }, { now }),
    { ok: false, code: "REPLAY_STORE_UNAVAILABLE" });
});

test("rejects a nonce already claimed by another request", async () => {
  assert.deepEqual(await claimGatewayNonce(envelope(), async () => ({ data: false }), { now }),
    { ok: false, code: "REPLAY_DETECTED" });
});

test("rejects invalid source, nonce, key id and expired TTL", async () => {
  assert.equal((await claimGatewayNonce({ ...envelope(), source_system: "OTHER" }, async () => ({ data: true }), { now })).code, "INVALID_NONCE_CLAIM");
  assert.equal((await claimGatewayNonce({ ...envelope(), nonce: "short" }, async () => ({ data: true }), { now })).code, "INVALID_NONCE_CLAIM");
  assert.equal((await claimGatewayNonce({ ...envelope(), signature_kid: "bad key" }, async () => ({ data: true }), { now })).code, "INVALID_NONCE_CLAIM");
  assert.equal((await claimGatewayNonce({ ...envelope(), expires_at: new Date(now - 1).toISOString() }, async () => ({ data: true }), { now })).code, "INVALID_NONCE_EXPIRY");
});

test("rejects unexpected RPC responses", async () => {
  assert.deepEqual(await claimGatewayNonce(envelope(), async () => ({ data: null }), { now }),
    { ok: false, code: "REPLAY_STORE_INVALID_RESPONSE" });
});
