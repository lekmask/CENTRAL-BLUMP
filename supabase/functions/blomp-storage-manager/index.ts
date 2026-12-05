import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { requireDbSuccess } from "../_shared/storage-audit.js";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client
} from "npm:@aws-sdk/client-s3";

const ENDPOINT = "https://storage.blomp.com";
const REGION = "us-east-1";
const NAMESPACES = ["IA_MEMORY", "BACKUP", "DEVELOPMENT", "AGENTS_IA", "OWNER", "DATA_ARCHIVES"] as const;
type Namespace = typeof NAMESPACES[number];
const ALLOWED_ORIGINS = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://lekmask.github.io",
  "https://central-blump.vercel.app",
  "https://central-blump-krs93bangbang-8237.vercel.app",
  "https://central-blump-kpmgoawkn-krs93bangbang-8237.vercel.app"
]);
const env = (name: string) => Deno.env.get(name) || "";
const cors = (origin: string | null) => ({
  ...(origin && ALLOWED_ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});
const respond = (status: number, body: Record<string, unknown>, headers: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

function hasAal2(jwt: string): boolean {
  try {
    const payload = jwt.split(".")[1];
    if (!payload) return false;
    const decoded = payload.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(payload.length / 4) * 4, "=");
    const claims = JSON.parse(atob(decoded));
    return claims?.aal === "aal2";
  } catch {
    return false;
  }
}

function validBucket(value: unknown): value is string {
  return typeof value === "string" &&
    value.length >= 3 && value.length <= 63 &&
    /^[a-z0-9][a-z0-9.-]+[a-z0-9]$/.test(value) &&
    !value.includes("..");
}
function validLabel(value: unknown): value is string {
  return typeof value === "string" && value.trim().length >= 2 &&
    value.trim().length <= 100 && !/[\u0000-\u001f]/.test(value);
}
function validCredentials(id: unknown, secret: unknown): boolean {
  return typeof id === "string" && id.trim().length >= 8 && id.trim().length <= 128 &&
    typeof secret === "string" && secret.length >= 16 && secret.length <= 256 &&
    !/[\r\n]/.test(id + secret);
}
function validNamespace(value: unknown): value is Namespace {
  return typeof value === "string" && NAMESPACES.includes(value as Namespace);
}
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}
function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
function decodeBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), character => character.charCodeAt(0));
}
async function resolveAccount(admin: any, accountId: string) {
  const { data: account, error } = await admin.from("storage_accounts")
    .select("id,label,bucket,endpoint,region,status,vault_secret_id,roundtrip_verified_at")
    .eq("id", accountId).maybeSingle();
  if (error || !account || !account.vault_secret_id || !account.bucket) throw new Error("STORAGE_ACCOUNT_UNAVAILABLE");
  const { data: raw, error: secretError } = await admin.rpc("read_storage_secret", { p_secret_id: account.vault_secret_id });
  if (secretError || typeof raw !== "string") throw new Error("STORAGE_SECRET_UNAVAILABLE");
  let credentials: Record<string, unknown>;
  try { credentials = JSON.parse(raw); } catch { throw new Error("STORAGE_SECRET_INVALID"); }
  if (!validCredentials(credentials.accessKeyId, credentials.secretAccessKey) ||
      typeof credentials.encryptionKey !== "string") throw new Error("STORAGE_SECRET_INVALID");
  const keyBytes = decodeBase64(credentials.encryptionKey);
  if (keyBytes.byteLength !== 32) throw new Error("STORAGE_ENCRYPTION_KEY_INVALID");
  const encryptionKey = await crypto.subtle.importKey("raw", toArrayBuffer(keyBytes), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  const client = new S3Client({
    region: account.region || REGION,
    endpoint: account.endpoint || ENDPOINT,
    forcePathStyle: true,
    credentials: {
      accessKeyId: credentials.accessKeyId as string,
      secretAccessKey: credentials.secretAccessKey as string
    }
  });
  return { account, client, encryptionKey };
}
async function encryptPayload(accountId: string, key: CryptoKey, objectKey: string, plaintext: Uint8Array) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const aad = new TextEncoder().encode(`CENTRAL_BLUMP:${accountId}:${objectKey}`);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: aad, tagLength: 128 }, key, toArrayBuffer(plaintext)
  ));
  const output = new Uint8Array(6 + iv.length + ciphertext.length);
  output.set(new TextEncoder().encode("CBENC1"), 0);
  output.set(iv, 6);
  output.set(ciphertext, 18);
  return output;
}
async function decryptPayload(accountId: string, key: CryptoKey, objectKey: string, encrypted: Uint8Array) {
  if (encrypted.length < 34 || new TextDecoder().decode(encrypted.slice(0, 6)) !== "CBENC1") {
    throw new Error("STORAGE_OBJECT_FORMAT_INVALID");
  }
  const iv = encrypted.slice(6, 18);
  const ciphertext = encrypted.slice(18);
  const aad = new TextEncoder().encode(`CENTRAL_BLUMP:${accountId}:${objectKey}`);
  return new Uint8Array(await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, additionalData: aad, tagLength: 128 }, key, toArrayBuffer(ciphertext)
  ));
}

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  if (origin && !ALLOWED_ORIGINS.has(origin)) return respond(403, { error: "Origine non autorisée." }, headers);
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return respond(405, { error: "Méthode non autorisée." }, headers);

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return respond(401, { error: "Connexion OWNER requise." }, headers);
  const url = env("SUPABASE_URL");
  const publishableKey = env("SUPABASE_PUBLISHABLE_KEY") || env("SUPABASE_ANON_KEY");
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !publishableKey || !serviceKey) return respond(503, { error: "Configuration serveur incomplète." }, headers);

  const userClient = createClient(url, publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const { data: authData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !authData.user) return respond(401, { error: "Session invalide." }, headers);
  if (!hasAal2(token)) return respond(403, { code: "OWNER_MFA_REQUIRED", error: "Authentification AAL2 requise." }, headers);
  const { data: isOwner, error: ownerError } = await userClient.rpc("is_blump_owner");
  if (ownerError || isOwner !== true) return respond(403, { error: "Accès réservé à un OWNER actif de CENTRAL BLUMP." }, headers);

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })
    .schema("blump_private");
  const actorId = authData.user.id;
  const audit = async (eventType: string, targetId: string | null, details: Record<string, unknown> = {}) => {
    await requireDbSuccess(admin.from("audit_events").insert({
      actor_type: "owner", actor_id: actorId, event_type: eventType,
      target_type: "storage_account", target_id: targetId, details
    }), "STORAGE_AUDIT_FAILED");
  };

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return respond(400, { error: "Requête JSON invalide." }, headers); }
  const action = typeof body.action === "string" ? body.action : "";

  try {
    if (action === "list") {
      const [{ data: accounts, error: accountError }, { data: routes, error: routeError }, { data: setting, error: settingError }] = await Promise.all([
        admin.from("storage_accounts").select("id,provider,label,bucket,status,endpoint,region,capacity_bytes,last_verified_at,roundtrip_verified_at,created_at").order("created_at", { ascending: false }),
        admin.from("storage_routes").select("namespace,storage_account_id,is_primary,updated_at").order("namespace"),
        admin.from("owner_settings").select("value").eq("key", "storage_policy").maybeSingle()
      ]);
      if (accountError || routeError || settingError) throw new Error("STORAGE_INVENTORY_FAILED");
      return respond(200, {
        accounts: accounts || [], routes: routes || [], namespaces: NAMESPACES,
        settings: setting?.value || { writes_enabled: false, ai_memory_writes_enabled: false }
      }, headers);
    }

    if (action === "add") {
      const label = typeof body.label === "string" ? body.label.trim() : "";
      const bucket = typeof body.bucket === "string" ? body.bucket.trim() : "";
      const accessKeyId = typeof body.accessKeyId === "string" ? body.accessKeyId.trim() : "";
      const secretAccessKey = typeof body.secretAccessKey === "string" ? body.secretAccessKey : "";
      if (!validLabel(label) || !validBucket(bucket) || !validCredentials(accessKeyId, secretAccessKey)) {
        return respond(400, { error: "Nom, bucket ou identifiants Blomp invalides." }, headers);
      }
      const { data: account, error: insertError } = await admin.from("storage_accounts")
        .insert({ provider: "blomp", label, bucket, endpoint: ENDPOINT, region: REGION, status: "pending" })
        .select("id,label,bucket,status,endpoint,region,created_at").single();
      if (insertError || !account) return respond(409, { error: "Impossible d'enregistrer ce compte. Vérifie que le nom n'existe pas déjà." }, headers);

      const encryptionKey = crypto.getRandomValues(new Uint8Array(32));
      const payload = JSON.stringify({ accessKeyId, secretAccessKey, encryptionKey: encodeBase64(encryptionKey) });
      const { data: secretId, error: vaultError } = await admin.rpc("store_storage_secret", {
        p_secret: payload, p_name: `central-blump-storage-${account.id}`,
        p_description: `Identifiants S3 chiffrés CENTRAL BLUMP : ${label}`
      });
      if (vaultError || typeof secretId !== "string") {
        await requireDbSuccess(admin.from("storage_accounts").update({ status: "error" }).eq("id", account.id), "STORAGE_ACCOUNT_STATUS_UPDATE_FAILED");
        await audit("STORAGE_ACCOUNT_ADD_FAILED", account.id, { reason: "vault_store_failed" });
        return respond(503, { error: "Le coffre sécurisé n'a pas accepté les identifiants. Le compte reste désactivé." }, headers);
      }
      const { error: updateError } = await admin.from("storage_accounts")
        .update({ vault_secret_id: secretId }).eq("id", account.id);
      if (updateError) {
        await requireDbSuccess(admin.from("storage_accounts").update({ status: "error" }).eq("id", account.id), "STORAGE_ACCOUNT_STATUS_UPDATE_FAILED");
        await audit("STORAGE_ACCOUNT_ADD_FAILED", account.id, { reason: "metadata_update_failed" });
        return respond(503, { error: "Le compte est enregistré mais son coffre n'a pas pu être lié. Il reste désactivé." }, headers);
      }
      await audit("STORAGE_ACCOUNT_ADDED", account.id, { provider: "blomp", bucket });
      return respond(201, { account, message: "Compte ajouté au coffre chiffré. Lance le test de connexion puis le test aller-retour avant toute affectation." }, headers);
    }

    if (action === "test" || action === "verify-roundtrip" || action === "disable") {
      const accountId = typeof body.accountId === "string" ? body.accountId : "";
      if (!/^[0-9a-f-]{36}$/i.test(accountId)) return respond(400, { error: "Identifiant de compte invalide." }, headers);
      const { data: account, error: accountError } = await admin.from("storage_accounts")
        .select("id,bucket,status,vault_secret_id").eq("id", accountId).maybeSingle();
      if (accountError || !account) return respond(404, { error: "Compte de stockage introuvable." }, headers);

      if (action === "disable") {
        // Disable writes first so later failures cannot leave an active policy on a disabled route.
        await requireDbSuccess(admin.from("owner_settings").upsert({
          key: "storage_policy", value: { writes_enabled: false, ai_memory_writes_enabled: false }, updated_at: new Date().toISOString()
        }), "STORAGE_POLICY_DISABLE_FAILED");
        await requireDbSuccess(admin.from("storage_accounts").update({ status: "disabled", roundtrip_verified_at: null }).eq("id", accountId), "STORAGE_DISABLE_FAILED");
        await requireDbSuccess(admin.from("storage_routes").delete().eq("storage_account_id", accountId), "STORAGE_ROUTE_DELETE_FAILED");
        await audit("STORAGE_ACCOUNT_DISABLED", accountId);
        return respond(200, { ok: true, message: "Compte désactivé. Les fichiers et identifiants chiffrés sont conservés." }, headers);
      }

      const resolved = await resolveAccount(admin, accountId);
      try {
        if (action === "test") {
          await resolved.client.send(new HeadBucketCommand({ Bucket: resolved.account.bucket }));
          const verifiedAt = new Date().toISOString();
          const { error } = await admin.from("storage_accounts")
            .update({ status: "active", last_verified_at: verifiedAt }).eq("id", accountId);
          if (error) throw new Error("STORAGE_TEST_METADATA_FAILED");
          await audit("STORAGE_ACCOUNT_TESTED", accountId, { result: "success" });
          return respond(200, { ok: true, message: "Connexion au bucket Blomp vérifiée." }, headers);
        }

        const objectKey = `owner/${actorId}/health-checks/${crypto.randomUUID()}.bin`;
        const plain = new TextEncoder().encode(`CENTRAL BLUMP encrypted round-trip check ${crypto.randomUUID()}`);
        let uploaded = false;
        try {
          const encrypted = await encryptPayload(accountId, resolved.encryptionKey, objectKey, plain);
          await resolved.client.send(new PutObjectCommand({
            Bucket: resolved.account.bucket, Key: objectKey, Body: encrypted,
            ContentType: "application/octet-stream", ContentLength: encrypted.byteLength
          }));
          uploaded = true;
          const downloaded = await resolved.client.send(new GetObjectCommand({ Bucket: resolved.account.bucket, Key: objectKey }));
          const bytes = await downloaded.Body?.transformToByteArray();
          if (!bytes) throw new Error("STORAGE_ROUNDTRIP_READ_FAILED");
          const decrypted = await decryptPayload(accountId, resolved.encryptionKey, objectKey, new Uint8Array(bytes));
          if (new TextDecoder().decode(decrypted) !== new TextDecoder().decode(plain)) throw new Error("STORAGE_ROUNDTRIP_MISMATCH");
        } finally {
          if (uploaded) await resolved.client.send(new DeleteObjectCommand({ Bucket: resolved.account.bucket, Key: objectKey }));
        }
        const verifiedAt = new Date().toISOString();
        const { error } = await admin.from("storage_accounts")
          .update({ status: "active", last_verified_at: verifiedAt, roundtrip_verified_at: verifiedAt })
          .eq("id", accountId);
        if (error) throw new Error("STORAGE_ROUNDTRIP_METADATA_FAILED");
        await audit("STORAGE_ROUNDTRIP_VERIFIED", accountId, { encrypted: true, read_back: true, deleted: true });
        return respond(200, { ok: true, roundtrip_verified_at: verifiedAt, message: "Chiffrement, écriture, lecture, déchiffrement et suppression du fichier témoin vérifiés." }, headers);
      } catch (error) {
        // Fail closed before attempting to mark the account unhealthy.
        await requireDbSuccess(admin.from("owner_settings").upsert({
          key: "storage_policy", value: { writes_enabled: false, ai_memory_writes_enabled: false }, updated_at: new Date().toISOString()
        }), "STORAGE_POLICY_DISABLE_FAILED");
        await requireDbSuccess(admin.from("storage_accounts").update({ status: "error", roundtrip_verified_at: null }).eq("id", accountId), "STORAGE_ACCOUNT_STATUS_UPDATE_FAILED");
        await audit("STORAGE_ACCOUNT_TEST_FAILED", accountId, { reason: "storage_test_failed" });
        throw error;
      } finally {
        resolved.client.destroy();
      }
    }

    if (action === "set-route") {
      const accountId = typeof body.accountId === "string" ? body.accountId : "";
      const namespace = body.namespace;
      if (!validNamespace(namespace) || !/^[0-9a-f-]{36}$/i.test(accountId)) {
        return respond(400, { error: "Espace ou compte de stockage invalide." }, headers);
      }
      const { data: account, error: lookupError } = await admin.from("storage_accounts")
        .select("id,status,roundtrip_verified_at").eq("id", accountId).maybeSingle();
      if (lookupError || !account || account.status !== "active" || !account.roundtrip_verified_at) {
        return respond(409, { error: "Ce compte doit être actif et avoir réussi le test aller-retour avant affectation." }, headers);
      }
      await requireDbSuccess(admin.from("owner_settings").upsert({
        key: "storage_policy", value: { writes_enabled: false, ai_memory_writes_enabled: false }, updated_at: new Date().toISOString()
      }), "STORAGE_POLICY_DISABLE_FAILED");
      await requireDbSuccess(admin.from("storage_routes").upsert({
        namespace, storage_account_id: accountId, is_primary: true, updated_at: new Date().toISOString()
      }), "STORAGE_ROUTE_UPDATE_FAILED");
      await audit("STORAGE_ROUTE_SET", accountId, { namespace });
      return respond(200, { ok: true, namespace, writes_disabled_until_revalidation: true }, headers);
    }

    if (action === "set-writes") {
      const writesEnabled = body.writesEnabled === true;
      const aiMemoryWritesEnabled = body.aiMemoryWritesEnabled === true;
      if (aiMemoryWritesEnabled && !writesEnabled) return respond(400, { error: "Les écritures mémoire IA exigent les écritures de stockage." }, headers);
      if (writesEnabled) {
        const { data: routes, error: routeError } = await admin.from("storage_routes")
          .select("namespace,storage_account_id");
        if (routeError) throw new Error("STORAGE_ROUTE_CHECK_FAILED");
        const routeMap = new Map((routes || []).map((route: { namespace: Namespace; storage_account_id: string }) => [route.namespace, route.storage_account_id]));
        const missing = NAMESPACES.filter(namespace => !routeMap.has(namespace));
        if (missing.length) return respond(409, { error: "Affecte un compte vérifié à chaque espace avant activation.", missing_namespaces: missing }, headers);
        const accountIds = [...new Set((routes || []).map((route: { storage_account_id: string }) => route.storage_account_id))];
        const { data: accounts, error: accountError } = await admin.from("storage_accounts")
          .select("id,status,roundtrip_verified_at").in("id", accountIds);
        if (accountError || (accounts || []).length !== accountIds.length ||
            (accounts || []).some((item: { status: string; roundtrip_verified_at: string | null }) => item.status !== "active" || !item.roundtrip_verified_at)) {
          return respond(409, { error: "Chaque compte affecté doit être actif et avoir réussi le test aller-retour." }, headers);
        }
        if (aiMemoryWritesEnabled && !routeMap.has("IA_MEMORY")) return respond(409, { error: "Aucun compte vérifié n'est affecté à la mémoire IA." }, headers);
      }
      // Persist an intent event before changing the write gate; never silently lose the audit trail.
      await audit("STORAGE_WRITE_POLICY_CHANGE_REQUESTED", null, { writes_enabled: writesEnabled, ai_memory_writes_enabled: aiMemoryWritesEnabled });
      await requireDbSuccess(admin.from("owner_settings").upsert({
        key: "storage_policy", value: { writes_enabled: writesEnabled, ai_memory_writes_enabled: aiMemoryWritesEnabled },
        updated_at: new Date().toISOString()
      }), "STORAGE_POLICY_UPDATE_FAILED");
      await audit("STORAGE_WRITE_POLICY_SET", null, { writes_enabled: writesEnabled, ai_memory_writes_enabled: aiMemoryWritesEnabled });
      return respond(200, { ok: true, writes_enabled: writesEnabled, ai_memory_writes_enabled: aiMemoryWritesEnabled }, headers);
    }

    return respond(400, { error: "Action inconnue." }, headers);
  } catch (error) {
    console.error("CENTRAL BLUMP storage manager failed.", error instanceof Error ? error.message : "unknown");
    return respond(500, { error: "Opération de stockage impossible. Vérifie la configuration, les droits et le compte fournisseur." }, headers);
  }
});
