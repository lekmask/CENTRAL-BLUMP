import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, randomUUID, sign, webcrypto } from "node:crypto";
import { canonicalizeEnvelope } from "./integration-protocol.mjs";
import { verifyAndClaimGatewayEnvelope } from "./gateway-ingress.mjs";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const publicRaw = publicKey.export({ format: "der", type: "spki" }).subarray(-32);
const publicKeyB64 = Buffer.from(publicRaw).toString("base64url");
const now = Date.now();

function signedEnvelope() {
  const envelope = {
    schema_version: 1,
    message_id: randomUUID(),
    idempotency_key: "cz-gateway-test-0001",
    source_system: "CASH_ZONE",
    destination_system: "BLOMP",
    message_type: "storage.inventory.request",
    created_at: new Date(now).toISOString(),
    expires_at: new Date(now + 60_000).toISOString(),
    correlation_id: randomUUID(),
    nonce: "0123456789abcdef0123456789abcdef",
    requested_capability: "storage.inventory.read",
    signature_kid: "cz-test-v1",
    signature: Buffer.alloc(64).toString("base64url"),
    payload: { namespace: "BACKUP" }
  };
  envelope.signature = sign(null, Buffer.from(canonicalizeEnvelope(envelope)), privateKey).toString("base64url");
  return envelope;
}

test("verifies signature before making the durable nonce claim", async () => {
  const envelope = signedEnvelope();
  let called = false;
  const result = await verifyAndClaimGatewayEnvelope(envelope, publicKeyB64, async (name, args) => {
    called = true;
    assert.equal(name, "claim_blomp_gateway_nonce");
    assert.equal(args.p_signature_kid, "cz-test-v1");
    return { data: true, error: null };
  }, { now, cryptoProvider: webcrypto });
  assert.deepEqual(result, { ok: true, capability: "storage.inventory.read" });
  assert.equal(called, true);
});

test("invalid signature is rejected before the replay store is called", async () => {
  const envelope = signedEnvelope();
  envelope.payload.namespace = "OWNER";
  let called = false;
  const result = await verifyAndClaimGatewayEnvelope(envelope, publicKeyB64, async () => {
    called = true;
    return { data: true };
  }, { now, cryptoProvider: webcrypto });
  assert.equal(result.code, "SIGNATURE_MISMATCH");
  assert.equal(called, false);
});

test("duplicate nonce prevents request processing", async () => {
  const result = await verifyAndClaimGatewayEnvelope(signedEnvelope(), publicKeyB64,
    async () => ({ data: false, error: null }), { now, cryptoProvider: webcrypto });
  assert.deepEqual(result, { ok: false, code: "REPLAY_DETECTED" });
});

test("missing durable replay store fails closed after signature verification", async () => {
  const result = await verifyAndClaimGatewayEnvelope(signedEnvelope(), publicKeyB64,
    null, { now, cryptoProvider: webcrypto });
  assert.deepEqual(result, { ok: false, code: "REPLAY_STORE_UNAVAILABLE" });
});
