import { createServer } from "node:http";
import { createClient } from "@supabase/supabase-js";
import { evaluateAction } from "./policy.mjs";
import { verifyAndClaimGatewayEnvelope } from "./gateway-ingress.mjs";

const port = Number(process.env.PORT || 8787);
const MAX_BODY_BYTES = 16 * 1024;
const server = createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Access-Control-Allow-Origin", "http://localhost:5173");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }

  if (req.method === "GET" && req.url === "/health") {
    const configured = Boolean(process.env.SUPABASE_URL
      && process.env.SUPABASE_SERVICE_ROLE_KEY
      && process.env.CASH_ZONE_GATEWAY_PUBLIC_KEY);
    res.writeHead(200);
    return res.end(JSON.stringify({
      status: "ok",
      mode: configured ? "gateway-configured-read-only" : "scaffold",
      integrations: { supabaseReplayStore: configured, cashZoneSignatureVerification: Boolean(process.env.CASH_ZONE_GATEWAY_PUBLIC_KEY), blomp: false }
    }));
  }

  if (req.method === "POST" && req.url === "/gateway/cash-zone/envelope") {
    const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, CASH_ZONE_GATEWAY_PUBLIC_KEY } = process.env;
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !CASH_ZONE_GATEWAY_PUBLIC_KEY) {
      res.writeHead(503);
      return res.end(JSON.stringify({ error: "GATEWAY_NOT_CONFIGURED" }));
    }
    if (!req.headers["content-type"]?.includes("application/json")) {
      res.writeHead(415);
      return res.end(JSON.stringify({ error: "JSON_REQUIRED" }));
    }
    let raw = "";
    let tooLarge = false;
    for await (const chunk of req) {
      if (tooLarge) continue;
      raw += chunk;
      if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
        tooLarge = true;
        raw = "";
      }
    }
    if (tooLarge) {
      res.writeHead(413);
      return res.end(JSON.stringify({ error: "BODY_TOO_LARGE" }));
    }
    let envelope;
    try { envelope = JSON.parse(raw || "{}"); }
    catch {
      res.writeHead(400);
      return res.end(JSON.stringify({ error: "INVALID_JSON" }));
    }
    let result;
    try {
      const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
        auth: { autoRefreshToken: false, persistSession: false }
      });
      result = await verifyAndClaimGatewayEnvelope(
        envelope,
        CASH_ZONE_GATEWAY_PUBLIC_KEY,
        (name, args) => supabase.rpc(name, args)
      );
    } catch {
      res.writeHead(503);
      return res.end(JSON.stringify({ error: "GATEWAY_UNAVAILABLE" }));
    }
    if (!result.ok) {
      const status = result.code === "REPLAY_DETECTED" ? 409
        : result.code === "REPLAY_STORE_UNAVAILABLE" ? 503
        : result.code === "REPLAY_STORE_INVALID_RESPONSE" ? 503
        : 401;
      res.writeHead(status);
      return res.end(JSON.stringify({ error: result.code }));
    }
    // Authentication and replay protection only. This endpoint never executes
    // the requested capability or performs a BLOMP storage operation.
    res.writeHead(202);
    return res.end(JSON.stringify({
      accepted: true,
      capability: result.capability,
      execution: "disabled",
      mode: "read-only-ingress"
    }));
  }

  if (req.method === "POST" && req.url === "/policy/check") {
    let body = "";
    for await (const chunk of req) body += chunk;
    try {
      const input = JSON.parse(body || "{}");
      const result = evaluateAction(input);
      res.writeHead(200); return res.end(JSON.stringify(result));
    } catch {
      res.writeHead(400); return res.end(JSON.stringify({ error: "invalid_json" }));
    }
  }
  res.writeHead(404);
  res.end(JSON.stringify({ error: "not_found" }));
});
server.listen(port, "0.0.0.0", () => console.log(`CENTRAL BLUMP API listening on ${port}`));
