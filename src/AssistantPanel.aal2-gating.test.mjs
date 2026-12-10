import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./AssistantPanel.jsx", import.meta.url), "utf8");

test("active OWNER sessions must complete AAL2 before assistant initialization", () => {
  assert.match(source, /ownerStatus !== "active" \|\| mfaState !== "verified"/);
  assert.match(source, /\}, \[session\?\.user\?\.id, session\?\.access_token, ownerStatus, mfaState, agentSlug\]\);/);
});

test("active OWNER with AAL1 is shown the MFA challenge instead of the chat", () => {
  assert.match(source, /if \(ownerStatus !== "active" \|\| mfaState !== "verified"\) return <section className="assistant-panel">/);
  assert.match(source, /ownerStatus === "active" \? "Une vérification MFA AAL2 est nécessaire pour accéder à l’assistant\."/);
});

test("claiming an OWNER invitation still uses the server-side protected Edge Function", () => {
  assert.match(source, /mfaState !== "verified"\) return;/);
  assert.match(source, /functions\.invoke\("claim-owner-invite"/);
});
