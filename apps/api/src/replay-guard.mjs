import { createHash } from "node:crypto";

const KEY_ID = /^[A-Za-z0-9_-]{1,64}$/;
const NONCE = /^[A-Za-z0-9_-]{16,128}$/;
const MAX_TTL_MS = 5 * 60 * 1000;

/**
 * Atomically claim a signed envelope nonce through the server-only Supabase
 * service-role client. The supplied rpc adapter must call the SQL function
 * public.claim_blomp_gateway_nonce; no raw nonce is persisted.
 */
export async function claimGatewayNonce(envelope, rpc, { now = Date.now() } = {}) {
  if (!envelope || typeof envelope !== "object" || Array.isArray(envelope)) {
    return { ok: false, code: "INVALID_ENVELOPE" };
  }
  if (typeof rpc !== "function") return { ok: false, code: "REPLAY_STORE_UNAVAILABLE" };
  if (envelope.source_system !== "CASH_ZONE"
      || typeof envelope.signature_kid !== "string"
      || !KEY_ID.test(envelope.signature_kid)
      || typeof envelope.nonce !== "string"
      || !NONCE.test(envelope.nonce)) {
    return { ok: false, code: "INVALID_NONCE_CLAIM" };
  }
  const createdAt = Date.parse(envelope.created_at);
  const expiresAt = Date.parse(envelope.expires_at);
  if (!Number.isFinite(createdAt) || !Number.isFinite(expiresAt)
      || expiresAt <= now || expiresAt <= createdAt
      || expiresAt - createdAt > MAX_TTL_MS || createdAt > now + 60_000
      || now - createdAt > 60_000) {
    return { ok: false, code: "INVALID_NONCE_EXPIRY" };
  }
  const nonceSha256 = createHash("sha256").update(envelope.nonce, "utf8").digest("hex");
  let result;
  try {
    result = await rpc("claim_blomp_gateway_nonce", {
      p_source_system: envelope.source_system,
      p_signature_kid: envelope.signature_kid,
      p_nonce_sha256: nonceSha256,
      p_expires_at: new Date(expiresAt).toISOString()
    });
  } catch {
    return { ok: false, code: "REPLAY_STORE_UNAVAILABLE" };
  }
  if (result?.error) return { ok: false, code: "REPLAY_STORE_UNAVAILABLE" };
  if (result?.data === true) return { ok: true };
  if (result?.data === false) return { ok: false, code: "REPLAY_DETECTED" };
  return { ok: false, code: "REPLAY_STORE_INVALID_RESPONSE" };
}
