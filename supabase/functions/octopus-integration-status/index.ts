const json = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

const hex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, "0")).join("");

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

Deno.serve(async (request: Request) => {
  if (request.method !== "GET") return json(405, { error: "METHOD_NOT_ALLOWED" });

  const secret = Deno.env.get("OCTOPUS_CENTRAL_HMAC_SECRET") || "";
  if (secret.length < 32) return json(503, { error: "INTEGRATION_NOT_CONFIGURED" });

  const timestamp = request.headers.get("x-octopus-timestamp") || "";
  const supplied = request.headers.get("x-octopus-signature") || "";
  const nonce = new URL(request.url).searchParams.get("nonce") || "";
  if (!/^\d{10}$/.test(timestamp) || !/^[a-f0-9]{32}$/.test(nonce) || !/^[a-f0-9]{64}$/.test(supplied)) {
    return json(401, { error: "INVALID_SIGNATURE" });
  }

  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
  if (age > 60) return json(401, { error: "SIGNATURE_EXPIRED" });

  const message = timestamp + "\nGET\n" + new URL(request.url).pathname + "\n" + nonce;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const expected = hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)));
  if (!constantTimeEqual(expected, supplied)) return json(401, { error: "INVALID_SIGNATURE" });

  // This endpoint is deliberately read-only and returns no account, file, user or secret data.
  // The timestamp bounds the signature lifetime. This idempotent health GET has no side effects, so replaying it cannot mutate state.
  return json(200, {
    service: "central-blomp",
    status: "ok",
    readOnly: true,
    writesEnabled: false,
    storageConnected: false,
    memoryConnected: false,
    agentsExecutionEnabled: false,
    capabilities: ["health"]
  });
});
