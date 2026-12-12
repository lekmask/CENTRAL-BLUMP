const encoder = new TextEncoder();

export const ALLOWED_MESSAGE_CAPABILITIES = Object.freeze({
  "storage.inventory.request": "storage.inventory.read",
  "storage.health.request": "storage.health.read",
  "backup.status.request": "backup.status.read",
  "agent.task.request": "agent.task.readonly",
  "audit.report.request": "audit.report.read"
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{16,128}$/;
const IDEMPOTENCY = /^[A-Za-z0-9:_-]{8,128}$/;
const FORBIDDEN_KEY = /(?:wallet|balance|transaction|user[_-]?(?:id|email)|player[_-]?id|profile[_-]?id|owner[_-]?id|account[_-]?id|telegram|access[_-]?key|secret|password|service[_-]?role|api[_-]?key|token)/i;
const SECRET_VALUE = /(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|\bBearer\s+[A-Za-z0-9._~-]{20,}|\bsb_secret_[A-Za-z0-9_-]{12,}|\bsk-[A-Za-z0-9_-]{16,}|\bgh[pousr]_[A-Za-z0-9]{20,})/i;

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (isPlainObject(value)) {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, stableValue(value[key])]));
  }
  if (typeof value === "number" && !Number.isFinite(value)) throw new TypeError("non_finite_number");
  if (value === undefined || typeof value === "function" || typeof value === "symbol" || typeof value === "bigint") {
    throw new TypeError("unsupported_value");
  }
  return value;
}

export function canonicalizeEnvelope(envelope) {
  if (!isPlainObject(envelope)) throw new TypeError("invalid_envelope");
  const { signature, ...unsigned } = envelope;
  return JSON.stringify(stableValue(unsigned));
}

function inspectPayload(value, depth = 0) {
  if (depth > 8) return "payload_too_deep";
  if (Array.isArray(value)) {
    if (value.length > 100) return "payload_array_too_large";
    for (const item of value) {
      const error = inspectPayload(item, depth + 1);
      if (error) return error;
    }
    return null;
  }
  if (isPlainObject(value)) {
    const entries = Object.entries(value);
    if (entries.length > 100) return "payload_object_too_large";
    for (const [key, item] of entries) {
      if (FORBIDDEN_KEY.test(key)) return "forbidden_payload_field";
      const error = inspectPayload(item, depth + 1);
      if (error) return error;
    }
    return null;
  }
  if (typeof value === "string" && (value.length > 8000 || SECRET_VALUE.test(value))) return "unsafe_payload_value";
  if (typeof value === "number" && !Number.isFinite(value)) return "invalid_payload_number";
  if (value === null || ["string", "number", "boolean"].includes(typeof value)) return null;
  return "invalid_payload_value";
}

function decodeBase64Url(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  try { return Uint8Array.from(atob(padded), char => char.charCodeAt(0)); }
  catch { return null; }
}

export function validateEnvelopeShape(envelope, { now = Date.now(), maxClockSkewMs = 60_000, maxTtlMs = 300_000, maxPayloadBytes = 16_384 } = {}) {
  if (!isPlainObject(envelope)) return { ok: false, code: "INVALID_ENVELOPE" };
  const allowedFields = new Set(["schema_version", "message_id", "idempotency_key", "source_system", "destination_system", "message_type", "created_at", "expires_at", "correlation_id", "nonce", "requested_capability", "signature_kid", "payload", "signature"]);
  if (Object.keys(envelope).some(key => !allowedFields.has(key))) return { ok: false, code: "UNKNOWN_ENVELOPE_FIELD" };
  if (envelope.schema_version !== 1) return { ok: false, code: "UNSUPPORTED_SCHEMA_VERSION" };
  if (!UUID.test(envelope.message_id || "") || !UUID.test(envelope.correlation_id || "")) return { ok: false, code: "INVALID_MESSAGE_ID" };
  if (!IDEMPOTENCY.test(envelope.idempotency_key || "")) return { ok: false, code: "INVALID_IDEMPOTENCY_KEY" };
  if (!TOKEN.test(envelope.nonce || "")) return { ok: false, code: "INVALID_NONCE" };
  if (envelope.source_system !== "CASH_ZONE" || envelope.destination_system !== "BLOMP") return { ok: false, code: "INVALID_ROUTE" };
  const capability = ALLOWED_MESSAGE_CAPABILITIES[envelope.message_type];
  if (!capability || envelope.requested_capability !== capability) return { ok: false, code: "MESSAGE_TYPE_NOT_ALLOWED" };
  if (typeof envelope.signature_kid !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(envelope.signature_kid)) return { ok: false, code: "INVALID_SIGNATURE_KEY_ID" };
  if (typeof envelope.signature !== "string" || !decodeBase64Url(envelope.signature)) return { ok: false, code: "INVALID_SIGNATURE" };
  if (!isPlainObject(envelope.payload)) return { ok: false, code: "INVALID_PAYLOAD" };
  const payloadError = inspectPayload(envelope.payload);
  if (payloadError) return { ok: false, code: payloadError.toUpperCase() };
  let payloadBytes;
  try { payloadBytes = encoder.encode(JSON.stringify(stableValue(envelope.payload))).byteLength; }
  catch { return { ok: false, code: "INVALID_PAYLOAD" }; }
  if (payloadBytes > maxPayloadBytes) return { ok: false, code: "PAYLOAD_TOO_LARGE" };
  const createdAt = Date.parse(envelope.created_at);
  const expiresAt = Date.parse(envelope.expires_at);
  if (!Number.isFinite(createdAt) || !Number.isFinite(expiresAt) || expiresAt <= createdAt) return { ok: false, code: "INVALID_MESSAGE_DATES" };
  if (createdAt > now + maxClockSkewMs || now - createdAt > maxClockSkewMs) return { ok: false, code: "MESSAGE_TIMESTAMP_OUT_OF_RANGE" };
  if (expiresAt <= now || expiresAt - createdAt > maxTtlMs) return { ok: false, code: "MESSAGE_EXPIRED_OR_TTL_TOO_LONG" };
  return { ok: true, capability };
}

export async function verifySignedEnvelope(envelope, publicKeyRaw, options = {}) {
  const shape = validateEnvelopeShape(envelope, options);
  if (!shape.ok) return shape;
  const cryptoProvider = options.cryptoProvider || globalThis.crypto;
  if (!cryptoProvider?.subtle) return { ok: false, code: "CRYPTO_UNAVAILABLE" };
  const keyBytes = typeof publicKeyRaw === "string" ? decodeBase64Url(publicKeyRaw) : publicKeyRaw;
  const signature = decodeBase64Url(envelope.signature);
  if (!keyBytes || keyBytes.byteLength !== 32 || !signature || signature.byteLength !== 64) return { ok: false, code: "INVALID_SIGNATURE_KEY" };
  try {
    const key = await cryptoProvider.subtle.importKey("raw", keyBytes, { name: "Ed25519" }, false, ["verify"]);
    const canonical = encoder.encode(canonicalizeEnvelope(envelope));
    const valid = await cryptoProvider.subtle.verify({ name: "Ed25519" }, key, signature, canonical);
    return valid ? { ok: true, capability: shape.capability, canonical } : { ok: false, code: "SIGNATURE_MISMATCH" };
  } catch {
    return { ok: false, code: "SIGNATURE_VERIFICATION_FAILED" };
  }
}
