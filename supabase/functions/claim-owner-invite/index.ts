import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://lekmask.github.io",
  "https://central-blump.vercel.app",
  "https://central-blump-krs93bangbang-8237.vercel.app",
  "https://central-blump-kpmgoawkn-krs93bangbang-8237.vercel.app",
  ...(Deno.env.get("CENTRAL_BLUMP_ALLOWED_ORIGINS") || "")
    .split(",").map(value => value.trim()).filter(Boolean)
]);
const cors = (origin: string | null) => ({
  ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});

const hasAal2 = (jwt: string): boolean => {
  try {
    const payload = jwt.split(".")[1];
    if (!payload) return false;
    const decoded = payload.replace(/-/g, "+").replace(/_/g, "/")
      .padEnd(Math.ceil(payload.length / 4) * 4, "=");
    const claims = JSON.parse(atob(decoded));
    return claims?.aal === "aal2";
  } catch {
    return false;
  }
};

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  const respond = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
  if (origin && !allowedOrigins.has(origin)) return respond(403, { error: "Origine non autorisée." });
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return respond(405, { error: "Méthode non autorisée." });

  const token = request.headers.get("Authorization")?.match(/^Bearer\\s+(.+)$/i)?.[1];
  if (!token) return respond(401, { error: "Connexion requise." });
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return respond(503, { error: "Configuration serveur incomplète." });

  const authClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  const user = authData?.user;
  if (authError || !user || !user.email_confirmed_at) {
    return respond(401, { error: "Un compte e-mail confirmé est requis." });
  }
  if (!hasAal2(token)) return respond(403, {
    code: "OWNER_MFA_REQUIRED",
    error: "Authentification AAL2 requise pour réclamer l’invitation OWNER."
  });

  const adminClient = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await adminClient.schema("blump_private").rpc("claim_owner_invite", { p_user_id: user.id });
  if (error) {
    console.error("CENTRAL BLUMP owner invite claim failed", error.message);
    return respond(503, { error: "La vérification de l’invitation OWNER est indisponible." });
  }
  if (data !== true) return respond(403, { error: "Aucune invitation OWNER en attente ne correspond à cette adresse e-mail confirmée." });
  return respond(200, { ok: true, role: "owner" });
});
