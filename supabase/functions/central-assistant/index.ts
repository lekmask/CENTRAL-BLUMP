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

const isUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

Deno.serve(async request => {
  const origin = request.headers.get("Origin");
  const headers = cors(origin);
  const respond = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

  if (origin && !allowedOrigins.has(origin)) return respond(403, { error: "Origine non autorisée." });
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return respond(405, { error: "Méthode non autorisée." });

  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return respond(401, { error: "Connexion OWNER requise." });

  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY");
  const provider = Deno.env.get("AI_PROVIDER") || "";
  const apiKey = Deno.env.get("AI_API_KEY") || "";
  const model = Deno.env.get("AI_MODEL") || "";
  if (!url || !key) return respond(503, { error: "Configuration Supabase serveur incomplète." });
  if (!provider || !apiKey || !model) {
    return respond(503, { error: "Le moteur IA CENTRAL BLUMP attend sa configuration serveur indépendante (AI_PROVIDER, AI_API_KEY, AI_MODEL)." });
  }
  const allowedGroqModels = new Set(["openai/gpt-oss-120b", "openai/gpt-oss-20b", "llama-3.3-70b-versatile"]);
  if (!["groq", "openrouter"].includes(provider) ||
      (provider === "groq" && (!allowedGroqModels.has(model) || Deno.env.get("AI_ZERO_SPEND_CONFIRMED") !== "true")) ||
      (provider === "openrouter" && !model.endsWith(":free"))) {
    return respond(503, { error: "Le fournisseur ou modèle IA n’est pas autorisé par la politique zéro dépense." });
  }

  const userClient = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } }
  });
  const { data: authData, error: authError } = await userClient.auth.getUser(token);
  if (authError || !authData.user) return respond(401, { error: "Session expirée. Reconnecte-toi." });
  if (!hasAal2(token)) return respond(403, {
    code: "OWNER_MFA_REQUIRED",
    error: "Authentification AAL2 requise pour l’assistant CENTRAL BLUMP."
  });

  const { data: ownerAllowed, error: ownerError } = await userClient.rpc("is_blump_owner");
  if (ownerError || ownerAllowed !== true) return respond(403, { error: "Accès réservé à un membre OWNER actif de CENTRAL BLUMP." });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return respond(400, { error: "Requête JSON invalide." });
  }
  const agentSlug = typeof body.agent_slug === "string" ? body.agent_slug : "";
  const conversationId = body.conversation_id;
  const requestId = body.request_id;
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!/^[a-z0-9-]{2,64}$/.test(agentSlug) || !isUuid(conversationId) || !isUuid(requestId) || !message || message.length > 1600) {
    return respond(400, { error: "Message ou identifiants invalides." });
  }

  const { data: conversation, error: conversationError } = await userClient
    .from("blump_assistant_conversations")
    .select("id, agent_slug")
    .eq("id", conversationId)
    .eq("user_id", authData.user.id)
    .maybeSingle();
  if (conversationError || conversation?.agent_slug !== agentSlug) {
    return respond(403, { error: "Cette conversation n’est pas accessible pour cet agent." });
  }

  const { data: agentRows, error: agentError } = await userClient.rpc("get_blump_agent_prompt", { p_agent_slug: agentSlug });
  const agent = Array.isArray(agentRows) ? agentRows[0] : null;
  if (agentError || !agent) return respond(404, { error: "Agent introuvable ou indisponible." });

  const { data: history, error: historyError } = await userClient
    .from("blump_assistant_messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (historyError) return respond(503, { error: "Impossible de charger l’historique de l’agent." });

  const messages = [
    {
      role: "system",
      content: [
        `Tu es l’assistant spécialisé de ${agent.display_name} dans CENTRAL BLUMP.`,
        agent.system_instructions || "Aide l’agent à réaliser ses missions dans son périmètre autorisé.",
        "Réponds en français, de façon claire, structurée et honnête.",
        "Ne prétends jamais avoir réalisé une action ou modifié un fichier si cela n'a pas été fait.",
        "N'exécute aucune suppression, déconnexion, restauration, partage externe ou modification de secret sans validation explicite OWNER.",
        "Ne demande jamais de mot de passe, clé privée, jeton ou secret."
      ].join("\n")
    },
    ...(history || []).reverse().map(item => ({ role: item.role, content: item.content })),
    { role: "user", content: message }
  ];

  const endpoint = provider === "groq"
    ? "https://api.groq.com/openai/v1/chat/completions"
    : "https://openrouter.ai/api/v1/chat/completions";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        ...(provider === "openrouter" ? { "HTTP-Referer": "https://central-blump.vercel.app", "X-Title": "CENTRAL BLUMP" } : {})
      },
      body: JSON.stringify({ model, messages, temperature: 0.3, max_tokens: 900 }),
      signal: controller.signal
    });
    if (!response.ok) {
      console.error("CENTRAL BLUMP AI provider error", response.status);
      return respond(502, { error: "Le fournisseur IA CENTRAL BLUMP est temporairement indisponible." });
    }
    const result = await response.json();
    const text = result?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) return respond(502, { error: "L’agent n’a pas renvoyé de réponse exploitable." });

    const { error: persistError } = await userClient.rpc("append_blump_assistant_messages", {
      p_conversation_id: conversationId,
      p_request_id: requestId,
      p_user_content: message,
      p_assistant_content: text
    });
    if (persistError) {
      console.error("CENTRAL BLUMP chat persistence failed", persistError);
      return respond(503, { error: "La réponse est prête, mais son enregistrement sécurisé a échoué." });
    }
    return respond(200, { text, conversation_id: conversationId, request_id: requestId });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return respond(504, { error: "La réponse a dépassé le délai autorisé." });
    console.error("CENTRAL BLUMP assistant failed", error);
    return respond(502, { error: "Impossible de joindre le moteur IA CENTRAL BLUMP." });
  } finally {
    clearTimeout(timeout);
  }
});
