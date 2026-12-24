import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";

async function unusedPort() {
  const probe = createServer();
  await new Promise((resolve, reject) => probe.listen(0, "127.0.0.1", resolve).once("error", reject));
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  return port;
}

async function waitForHealth(baseUrl, child) {
  for (let attempt = 0; attempt < 40; attempt++) {
    if (child.exitCode !== null) throw new Error("API process exited before becoming ready");
    try {
      const response = await fetch(baseUrl + "/health");
      if (response.ok) return response;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error("API did not become ready");
}

test("gateway ingress fails closed when server credentials are absent", async () => {
  const port = await unusedPort();
  const child = spawn(process.execPath, ["apps/api/src/server.mjs"], {
    env: {
      ...process.env,
      PORT: String(port),
      SUPABASE_URL: "",
      SUPABASE_SERVICE_ROLE_KEY: "",
      CASH_ZONE_GATEWAY_PUBLIC_KEY: ""
    },
    stdio: "ignore"
  });
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    const health = await waitForHealth(baseUrl, child);
    assert.deepEqual(await health.json(), {
      status: "ok",
      mode: "scaffold",
      integrations: {
        supabaseReplayStore: false,
        cashZoneSignatureVerification: false,
        blomp: false
      }
    });
    const response = await fetch(baseUrl + "/gateway/cash-zone/envelope", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ schema_version: 1 })
    });
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: "GATEWAY_NOT_CONFIGURED" });
  } finally {
    child.kill("SIGTERM");
  }
});
