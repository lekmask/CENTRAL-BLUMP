import { createServer } from "node:http";
import { evaluateAction } from "./policy.mjs";

const port = Number(process.env.PORT || 8787);
const server = createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "http://localhost:5173");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200); return res.end(JSON.stringify({ status: "ok", mode: "scaffold", integrations: { supabase: false, blomp: false } }));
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
  res.writeHead(404); res.end(JSON.stringify({ error: "not_found" }));
});
server.listen(port, "0.0.0.0", () => console.log(`CENTRAL BLUMP API listening on ${port}`));
