import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";

let child;
let baseUrl;

async function unusedPort() {
  const probe = net.createServer();
  await new Promise((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", resolve);
  });
  const address = probe.address();
  const port = typeof address === "object" && address ? address.port : 0;
  await new Promise((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));
  return port;
}

before(async () => {
  const port = await unusedPort();
  baseUrl = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ["apps/api/src/server.mjs"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      SUPABASE_URL: "",
      SUPABASE_SERVICE_ROLE_KEY: "",
      BLOMP_GATEWAY_PUBLIC_KEYS: ""
    },
    stdio: "ignore"
  });

  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Gateway server exited with code ${child.exitCode}`);
    try {
      const response = await fetch(`${baseUrl}/health`);
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error("Gateway server did not become ready");
});

after(() => {
  if (child && child.exitCode === null) child.kill("SIGTERM");
});

test("health endpoint reports scaffold and no configured integrations", async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.mode, "scaffold");
  assert.deepEqual(body.integrations, { supabase: false, blomp: false });
  assert.equal(body.gateway, "verification-only");
});

test("gateway ingress fails closed when server credentials and public keys are absent", async () => {
  const response = await fetch(`${baseUrl}/gateway/ingress`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ signature_kid: "test-key" })
  });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    ok: false,
    code: "GATEWAY_VERIFICATION_NOT_CONFIGURED"
  });
});

test("gateway ingress rejects malformed JSON without processing", async () => {
  const response = await fetch(`${baseUrl}/gateway/ingress`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{invalid"
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { ok: false, code: "INVALID_JSON" });
});

test("gateway ingress rejects request bodies larger than 20 KB", async () => {
  const response = await fetch(`${baseUrl}/gateway/ingress`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ payload: "x".repeat(21_000) })
  });
  assert.equal(response.status, 413);
  assert.deepEqual(await response.json(), { ok: false, code: "PAYLOAD_TOO_LARGE" });
});
