import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, randomUUID, sign, webcrypto } from "node:crypto";
import { canonicalizeEnvelope, validateEnvelopeShape, verifySignedEnvelope } from "./integration-protocol.mjs";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const publicRaw = publicKey.export({ format: "der", type: "spki" }).subarray(-32);
const publicKeyB64 = Buffer.from(publicRaw).toString("base64url");
const now = Date.now();
const uuid = () => randomUUID();

function unsignedEnvelope(overrides = {}) {
  return {
    schema_version: 1,
    message_id: uuid(),
    idempotency_key: "cz-bridge-test-0001",
    source_system: "CASH_ZONE",
    destination_system: "BLOMP",
    message_type: "storage.inventory.request",
    created_at: new Date(now).toISOString(),
    expires_at: new Date(now + 60_000).toISOString(),
    correlation_id: uuid(),
    nonce: "0123456789abcdef0123456789abcdef",
    requested_capability: "storage.inventory.read",
    signature_kid: "cz-bridge-test-v1",
    signature: Buffer.alloc(64).toString("base64url"),
    payload: { namespace: "BACKUP", include_capacity: true },
    ...overrides
  };
}

function signedEnvelope(overrides = {}) {
  const envelope = unsignedEnvelope(overrides);
  const bytes = Buffer.from(canonicalizeEnvelope(envelope));
  envelope.signature = sign(null, bytes, privateKey).toString("base64url");
  return envelope;
}

test("accepts a correctly signed read-only inventory request", async () => {
  const result = await verifySignedEnvelope(signedEnvelope(), publicKeyB64, { now, cryptoProvider: webcrypto });
  assert.equal(result.ok, true);
  assert.equal(result.capability, "storage.inventory.read");
});

test("canonical serialization is stable regardless of object key order", () => {
  const a = { z: 1, payload: { b: 2, a: 1 } };
  const b = { payload: { a: 1, b: 2 }, z: 1 };
  assert.equal(canonicalizeEnvelope(a), canonicalizeEnvelope(b));
});

test("rejects payload tampering after signature", async () => {
  const envelope = signedEnvelope();
  envelope.payload.namespace = "OWNER";
  const result = await verifySignedEnvelope(envelope, publicKeyB64, { now, cryptoProvider: webcrypto });
  assert.equal(result.code, "SIGNATURE_MISMATCH");
});

test("rejects an expired message", () => {
  const result = validateEnvelopeShape(unsignedEnvelope({ created_at: new Date(now - 30_000).toISOString(), expires_at: new Date(now - 1).toISOString() }), { now });
  assert.equal(result.code, "MESSAGE_EXPIRED_OR_TTL_TOO_LONG");
});

test("rejects a timestamp outside the allowed clock skew", () => {
  const result = validateEnvelopeShape(unsignedEnvelope({ created_at: new Date(now - 120_000).toISOString() }), { now });
  assert.equal(result.code, "MESSAGE_TIMESTAMP_OUT_OF_RANGE");
});

test("rejects an unknown message type or mismatched capability", () => {
  const unknown = validateEnvelopeShape(unsignedEnvelope({ message_type: "storage.delete.request" }), { now });
  assert.equal(unknown.code, "MESSAGE_TYPE_NOT_ALLOWED");
  const mismatch = validateEnvelopeShape(unsignedEnvelope({ requested_capability: "storage.delete" }), { now });
  assert.equal(mismatch.code, "MESSAGE_TYPE_NOT_ALLOWED");
});

test("rejects messages routed from an unexpected system", () => {
  const result = validateEnvelopeShape(unsignedEnvelope({ source_system: "BLOMP" }), { now });
  assert.equal(result.code, "INVALID_ROUTE");
});

test("rejects financial, identity and secret fields in the payload", () => {
  const result = validateEnvelopeShape(unsignedEnvelope({ payload: { wallet_balance: 100 } }), { now });
  assert.equal(result.code, "FORBIDDEN_PAYLOAD_FIELD");
  const identity = validateEnvelopeShape(unsignedEnvelope({ payload: { user_id: "123" } }), { now });
  assert.equal(identity.code, "FORBIDDEN_PAYLOAD_FIELD");
});

test("rejects oversized payloads", () => {
  const result = validateEnvelopeShape(unsignedEnvelope({ payload: { note: "x".repeat(17_000) } }), { now });
  assert.equal(result.code, "UNSAFE_PAYLOAD_VALUE");
});

test("rejects invalid nonce and idempotency keys", () => {
  assert.equal(validateEnvelopeShape(unsignedEnvelope({ nonce: "short" }), { now }).code, "INVALID_NONCE");
  assert.equal(validateEnvelopeShape(unsignedEnvelope({ idempotency_key: "x" }), { now }).code, "INVALID_IDEMPOTENCY_KEY");
});

test("rejects a malformed or incorrect signature", async () => {
  const envelope = signedEnvelope();
  envelope.signature = "not-a-signature";
  const result = await verifySignedEnvelope(envelope, publicKeyB64, { now, cryptoProvider: webcrypto });
  assert.equal(result.ok, false);
});
