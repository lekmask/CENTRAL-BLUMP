import { createServer } from "node:http";
import { createClient } from "@supabase/supabase-js";
import { evaluateAction } from "./policy.mjs";
import { verifyAndClaimGatewayEnvelope } from "./gateway-ingress.mjs";

const port = Number(process.env.PORT || 8787);
const MAX_GATEWAY_BODY_BYTES = 20_000;

async function readJsonBody(req, maxBytes = MAX_GATEWAY_BODY_BYTES) {
  const declaredLength = Number(req.headers["content-length"] || 0);
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    req.resume();
    throw new Error("BODY_TOO_LARGE");
  }

  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.byteLength;
    if (total > maxBytes) {
      req.resume();
      throw new Error("BODY_TOO_LARGE");
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return JSON.parse(raw || "{}");
}

function gatewayPublicKey(kid) {
  const raw = process.env.BLOMP_GATEWAY_PUBLIC_KEYS;
  if (!raw) return null;
  try {
    const keys = JSON.parse(raw);
    const value = keys && typeof keys === "object" && !Array.isArray(keys) ? keys[kid] : null;
    return typeof value === "string" && value.trim() ? value.trim() : null;
  } catch {
    return null;
  }
}

const server = createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "http://localhost:5173");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  const send = (status, payload) => {
    res.writeHead(status);
    res.end(JSON.stringify(payload));
  };

  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  if (req.method === "GET" && req.url === "/health") {
    return send(200, {
      status: "ok",
      mode: "scaffold",
      integrations: {
        supabase: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
        blomp: false
      },
      gateway: "verification-only"
    });
  }

  if (req.method === "POST" && req.url === "/policy/check") {
    try {
      const result = evaluateAction(await readJsonBody(req));
      return send(200, result);
    } catch (error) {
      return send(error instanceof Error && error.message === "BODY_TOO_LARGE" ? 413 : 400,
        { error: error instanceof Error && error.message === "BODY_TOO_LARGE" ? "body_too_large" : "invalid_json" });
    }
  }

  if (req.method === "POST" && req.url === "/gateway/ingress") {
    let envelope;
    try {
      envelope = await readJsonBody(req);
    } catch (error) {
      return send(error instanceof Error && error.message === "BODY_TOO_LARGE" ? 413 : 400,
        { ok: false, code: error instanceof Error && error.message === "BODY_TOO_LARGE" ? "PAYLOAD_TOO_LARGE" : "INVALID_JSON" });
    }

    const publicKey = gatewayPublicKey(envelope?.signature_kid);
    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!publicKey || !supabaseUrl || !serviceRoleKey) {
      return send(503, { ok: false, code: "GATEWAY_VERIFICATION_NOT_CONFIGURED" });
    }

    try {
      const admin = createClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false }
      });
      const result = await verifyAndClaimGatewayEnvelope(
        envelope,
        publicKey,
        (name, args) => admin.rpc(name, args)
      );
      if (!result.ok) {
        const status = result.code === "REPLAY_DETECTED" ? 409
          : result.code === "REPLAY_STORE_UNAVAILABLE" ? 503 : 401;
        return send(status, result);
      }

      // Verification and durable replay claim only. No Blomp access, file read/write,
      // agent dispatch, task creation, or capability execution is performed here.
      return send(202, {
        ok: true,
        accepted: false,
        verified: true,
        nonce_claimed: true,
        capability: result.capability,
        mode: "verification-only"
      });
    } catch {
      return send(503, { ok: false, code: "GATEWAY_VERIFICATION_UNAVAILABLE" });
    }
  }

  return send(404, { error: "not_found" });
});
server.listen(port, "0.0.0.0", () => console.log(`CENTRAL BLUMP API listening on ${port}`));
