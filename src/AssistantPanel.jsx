import { useEffect, useRef, useState } from "react";
import { LockKeyhole, MessageCircle, Send, Sparkles } from "lucide-react";
import { supabase, supabaseConfigured } from "./supabase";
import VoiceAssistantControls from "./VoiceAssistantControls.jsx";

const AGENTS = [
  ["central-director", "IA centrale BLOMP — Direction OWNER"],
  ["blomp-ia-liaison", "BLUMP IA LIAISON"],
  ["storage-manager", "IA Stockage"],
  ["file-manager", "IA Fichiers"],
  ["memory-manager", "IA Mémoire"],
  ["backup-manager", "IA Sauvegardes"],
  ["security-auditor", "IA Sécurité"],
  ["central-director-assistant", "Assistant IA centrale"],
  ["blomp-ia-liaison-assistant", "Assistant BLUMP IA LIAISON"],
  ["storage-manager-assistant", "Assistant IA Stockage"],
  ["file-manager-assistant", "Assistant IA Fichiers"],
  ["memory-manager-assistant", "Assistant IA Mémoire"],
  ["backup-manager-assistant", "Assistant IA Sauvegardes"],
  ["security-auditor-assistant", "Assistant IA Sécurité"]
];

const QUICK_ACTIONS = [
  ["Continuer", "Continuons sur le sujet actuel. Développe la suite de ta réponse."],
  ["Appliquer la solution", "Prépare l’application de la solution proposée. Explique les étapes et demande une validation OWNER explicite avant toute action sensible ou irréversible."],
  ["Autre solution", "Propose une autre solution, avec ses avantages et ses limites."]
];

export default function AssistantPanel() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [mfaState, setMfaState] = useState("checking");
  const [mfaFactorId, setMfaFactorId] = useState("");
  const [mfaQr, setMfaQr] = useState("");
  const [mfaSecret, setMfaSecret] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [ownerStatus, setOwnerStatus] = useState("checking");
  const [agentSlug, setAgentSlug] = useState("central-director");
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const endRef = useRef(null);
  const generation = useRef(0);

  useEffect(() => {
    if (!supabaseConfigured) return undefined;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) setSession(data.session);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let alive = true;
    if (!session?.user?.id || !supabase) {
      setMfaState("signed-out");
      setMfaFactorId("");
      setMfaQr("");
      setMfaSecret("");
      setMfaCode("");
      return undefined;
    }
    setMfaState("checking");
    (async () => {
      try {
        const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (assuranceError) throw assuranceError;
        if (assurance?.currentLevel === "aal2") {
          if (alive) setMfaState("verified");
          return;
        }
        const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
        if (factorsError) throw factorsError;
        const totpFactors = factors?.totp || [];
        const verifiedFactor = totpFactors.find(factor => factor.status === "verified");
        if (!alive) return;
        if (verifiedFactor) {
          setMfaFactorId(verifiedFactor.id);
          setMfaState("challenge");
        } else if (totpFactors.some(factor => factor.status === "unverified")) {
          setMfaState("pending-factor");
        } else {
          setMfaState("enroll-required");
        }
      } catch (error) {
        if (alive) {
          setMfaState("error");
          setNotice(error.message || "Impossible de vérifier la protection MFA.");
        }
      }
    })();
    return () => { alive = false; };
  }, [session?.user?.id, session?.access_token]);

  useEffect(() => {
    let alive = true;
    if (!session?.user?.id || !supabase) {
      setOwnerStatus("signed-out");
      return undefined;
    }
    setOwnerStatus("checking");
    supabase.rpc("is_blump_owner").then(({ data, error }) => {
      if (!alive) return;
      if (error) {
        setOwnerStatus("error");
        setNotice("Impossible de vérifier l’autorisation OWNER sur CENTRAL BLUMP.");
      } else {
        setOwnerStatus(data === true ? "active" : "pending");
      }
    });
    return () => { alive = false; };
  }, [session?.user?.id, session?.access_token]);

  useEffect(() => {
    let alive = true;
    let channel = null;
    generation.current += 1;
    setMessages([]);
    setConversationId(null);
    if (!session?.user?.id || ownerStatus !== "active" || mfaState !== "verified" || !supabase) return undefined;

    const loadMessages = async id => {
      const { data, error } = await supabase
        .from("blump_assistant_messages")
        .select("id, role, content, created_at")
        .eq("conversation_id", id)
        .order("created_at", { ascending: true })
        .limit(100);
      if (error) throw error;
      if (alive) setMessages(data || []);
    };

    const initialize = async () => {
      setLoading(true);
      try {
        const { data: id, error } = await supabase.rpc("get_or_create_blump_assistant_conversation", {
          p_agent_slug: agentSlug
        });
        if (error) throw error;
        if (!id || !alive) return;
        setConversationId(id);
        await loadMessages(id);
        if (!alive) return;
        channel = supabase
          .channel("blump-chat-" + id)
          .on("postgres_changes", {
            event: "INSERT",
            schema: "public",
            table: "blump_assistant_messages",
            filter: "conversation_id=eq." + id
          }, payload => {
            const row = payload.new;
            if (!row?.id) return;
            setMessages(current => current.some(item => item.id === row.id)
              ? current
              : [...current, row].sort((a, b) => new Date(a.created_at) - new Date(b.created_at)));
          })
          .subscribe(status => {
            if (status === "SUBSCRIBED") loadMessages(id).catch(error => {
              if (alive) setNotice(error.message || "Historique indisponible.");
            });
          });
      } catch (error) {
        if (alive) setNotice(error.message || "Impossible de charger cette conversation.");
      } finally {
        if (alive) setLoading(false);
      }
    };
    initialize();
    return () => {
      alive = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, [session?.user?.id, session?.access_token, ownerStatus, mfaState, agentSlug]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  async function startMfaEnrollment() {
    if (!supabase || !session || authBusy) return;
    setAuthBusy(true);
    setNotice("");
    try {
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "CENTRAL BLUMP OWNER"
      });
      if (error) throw error;
      setMfaFactorId(data.id);
      setMfaQr(data.totp.qr_code);
      setMfaSecret(data.totp.secret);
      setMfaCode("");
      setMfaState("enroll");
    } catch (error) {
      setNotice(error.message || "Impossible de démarrer l’inscription MFA.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function verifyMfa(event) {
    event.preventDefault();
    if (!supabase || !mfaFactorId || !/^\d{6,8}$/.test(mfaCode) || authBusy) return;
    setAuthBusy(true);
    setNotice("");
    try {
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: mfaFactorId });
      if (challengeError) throw challengeError;
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: challenge.id,
        code: mfaCode
      });
      if (verifyError) throw verifyError;
      const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError) throw assuranceError;
      if (assurance?.currentLevel !== "aal2") throw new Error("Le niveau AAL2 n’a pas été confirmé. Vérifie le code et réessaie.");
      setMfaState("verified");
      setMfaCode("");
      setMfaQr("");
      setMfaSecret("");
      setNotice("Protection MFA confirmée. Tu peux maintenant demander l’activation de l’invitation OWNER.");
    } catch (error) {
      setNotice(error.message || "Le code MFA n’a pas pu être vérifié.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function sendLink(event) {
    event.preventDefault();
    if (!supabase || !email.trim() || authBusy) return;
    setAuthBusy(true);
    setNotice("");
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin }
      });
      if (error) throw error;
      setNotice("Lien de connexion envoyé. Ouvre l’e-mail sur ce téléphone pour confirmer la connexion.");
    } catch (error) {
      setNotice(error.message || "Impossible d’envoyer le lien de connexion.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function requestOwnerAccess() {
    if (!supabase || !session || mfaState !== "verified") return;
    setAuthBusy(true);
    setNotice("");
    try {
      const { data, error } = await supabase.functions.invoke("claim-owner-invite", { body: {} });
      if (error) {
        let detail = error.message || "Invitation OWNER indisponible.";
        if (error.context instanceof Response) {
          const body = await error.context.json();
          if (typeof body?.error === "string") detail = body.error;
        }
        throw new Error(detail);
      }
      if (data?.ok !== true) throw new Error("L’invitation OWNER n’a pas été validée.");
      const { data: allowed, error: verifyError } = await supabase.rpc("is_blump_owner");
      if (verifyError || allowed !== true) throw new Error("Invitation validée, mais les droits OWNER ne sont pas encore visibles. Recharge la page.");
      setOwnerStatus("active");
      setNotice("Invitation OWNER confirmée. Accès activé pour ce compte.");
    } catch (error) {
      setNotice(error.message || "Impossible de récupérer l’invitation OWNER. Vérifie que tu utilises l’adresse e-mail invitée.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function sendMessage(event, suggestedText = null) {
    event?.preventDefault?.();
    const text = String(suggestedText ?? input).trim();
    if (!text || sending || !conversationId || !supabase) return;
    const requestId = window.crypto?.randomUUID?.();
    if (!requestId) {
      setNotice("Ce navigateur ne permet pas de sécuriser la demande. Mets-le à jour.");
      return;
    }
    const currentGeneration = generation.current;
    const previous = messages;
    setMessages([...previous, { role: "user", content: text, pending: true }]);
    setInput("");
    setSending(true);
    setNotice("");
    try {
      const { data, error } = await supabase.functions.invoke("central-assistant", {
        body: {
          agent_slug: agentSlug,
          conversation_id: conversationId,
          request_id: requestId,
          message: text
        }
      });
      if (error) {
        let detail = error.message || "L’assistant n’a pas répondu.";
        if (error.context instanceof Response) {
          const body = await error.context.json();
          if (typeof body?.error === "string") detail = body.error;
        }
        throw new Error(detail);
      }
      if (typeof data?.text !== "string" || !data.text.trim()) throw new Error("Réponse IA vide.");
      if (generation.current !== currentGeneration) return;
      const { data: rows, error: historyError } = await supabase
        .from("blump_assistant_messages")
        .select("id, role, content, created_at")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })
        .limit(100);
      if (historyError) throw historyError;
      setMessages(rows || [...previous, { role: "user", content: text }, { role: "assistant", content: data.text }]);
    } catch (error) {
      if (generation.current === currentGeneration) {
        setMessages(previous);
        setInput(text);
        setNotice(error.message || "La discussion est indisponible.");
      }
    } finally {
      if (generation.current === currentGeneration) setSending(false);
    }
  }

  if (!supabaseConfigured) return <section className="assistant-panel"><h2>Connexion CENTRAL BLUMP requise</h2><p>Renseigne VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans l’environnement de déploiement. La clé publique est conçue pour le navigateur ; aucune clé secrète ne doit y être placée.</p></section>;

  if (!session) return <section className="assistant-panel">
    <div className="assistant-heading"><span><LockKeyhole size={18}/></span><div><h2>Connexion OWNER</h2><p>Connecte le même compte sur tes deux téléphones pour retrouver le même historique.</p></div></div>
    <form className="assistant-login" onSubmit={sendLink}>
      <label htmlFor="blump-owner-email">Adresse e-mail</label>
      <input id="blump-owner-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="Ton adresse e-mail"/>
      <button className="primary" type="submit" disabled={authBusy}>{authBusy ? "Envoi…" : "Recevoir un lien sécurisé"}</button>
    </form>
    {notice && <p className="assistant-notice" role="status">{notice}</p>}
  </section>;

  if (ownerStatus !== "active" || mfaState !== "verified") return <section className="assistant-panel">
    <div className="assistant-heading"><span><LockKeyhole size={18}/></span><div><h2>Vérification de l’accès OWNER</h2><p>{ownerStatus === "checking" ? "Vérification de ton autorisation…" : ownerStatus === "pending" ? "Ton compte est connecté, mais son rôle OWNER n’a pas encore été activé." : ownerStatus === "active" ? "Une vérification MFA AAL2 est nécessaire pour accéder à l’assistant." : "L’autorisation OWNER n’a pas pu être vérifiée."}</p></div></div>
    <div className="owner-mfa">
      <h3>Vérification renforcée — application d’authentification</h3>
      {mfaState === "checking" && <p>Vérification du niveau de sécurité…</p>}
      {mfaState === "enroll-required" && <>
        <p>Aucun facteur TOTP actif n’est détecté. Configure une application d’authentification (par exemple une application TOTP compatible) pour protéger l’accès OWNER.</p>
        <button className="primary" onClick={startMfaEnrollment} disabled={authBusy}>{authBusy ? "Préparation…" : "Configurer la MFA"}</button>
      </>}
      {mfaState === "enroll" && <>
        <p>Scanne ce QR code avec ton application d’authentification, puis saisis le code à usage unique affiché.</p>
        <div className="storage-qr">
          <img src={mfaQr} alt="QR code de configuration MFA" />
          <p>Clé de secours manuelle : <strong>{mfaSecret}</strong></p>
          <small>Ne partage jamais ce QR code ni cette clé. Ils permettent de générer tes codes MFA.</small>
        </div>
      </>}
      {mfaState === "challenge" && <p>Saisis le code actuel de ton application d’authentification pour confirmer le niveau AAL2.</p>}
      {(mfaState === "enroll" || mfaState === "challenge") && <form className="assistant-login owner-mfa-form" onSubmit={verifyMfa}>
        <label htmlFor="owner-mfa-code">Code d’authentification</label>
        <input id="owner-mfa-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,8}" maxLength={8} required value={mfaCode} onChange={event => setMfaCode(event.target.value.replace(/\D/g, "").slice(0, 8))} placeholder="Code à 6 chiffres" />
        <button className="primary" type="submit" disabled={authBusy || !/^\d{6,8}$/.test(mfaCode)}>{authBusy ? "Vérification…" : "Vérifier le code MFA"}</button>
      </form>}
      {mfaState === "verified" && <p className="owner-mfa-success">Protection MFA confirmée — niveau AAL2.</p>}
      {mfaState === "pending-factor" && <p className="assistant-notice error">Un facteur TOTP non vérifié existe déjà. Par sécurité, aucun second facteur n’est créé automatiquement. Il faut d’abord terminer ou retirer ce facteur inachevé dans les paramètres d’authentification.</p>}
      {mfaState === "error" && <p className="assistant-notice error">La vérification MFA a échoué. Recharge la page et réessaie.</p>}
    </div>
    {ownerStatus === "pending" && mfaState === "verified" && <button className="primary" onClick={requestOwnerAccess} disabled={authBusy}>Récupérer l’invitation OWNER</button>}
    <button className="text-button" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
    {notice && <p className="assistant-notice" role="status">{notice}</p>}
  </section>;

  return <section className="assistant-panel">
    <div className="assistant-heading"><span><Sparkles size={18}/></span><div><h2>Discussion avec l’IA centrale BLOMP</h2><p>Historique privé enregistré dans CENTRAL BLUMP et synchronisé entre appareils.</p></div><button className="text-button" onClick={() => supabase.auth.signOut()}>Quitter</button></div>
    <label className="assistant-agent-label" htmlFor="blump-agent">Agent</label>
    <select id="blump-agent" value={agentSlug} onChange={event => setAgentSlug(event.target.value)} disabled={sending}>
      {AGENTS.map(([slug, label]) => <option value={slug} key={slug}>{label}</option>)}
    </select>
    <div className="assistant-chat-messages" aria-live="polite">
      {loading && <p className="assistant-muted">Chargement de la conversation…</p>}
      {!loading && messages.length === 0 && <article className="assistant-message assistant"><small>ASSISTANT</small><p>Bonjour. Je suis prêt à travailler sur les missions de cet agent, dans les limites de ses autorisations.</p><div className="assistant-actions">{QUICK_ACTIONS.map(([label, prompt]) => <button key={label} onClick={() => sendMessage(null, prompt)} disabled={!conversationId || sending}>{label}</button>)}</div></article>}
      {messages.map((item, index) => <article className={"assistant-message " + item.role} key={item.id || index}><small>{item.role === "user" ? "TOI" : "ASSISTANT"}</small><p>{item.content}</p>{item.role === "assistant" && index === messages.length - 1 && !sending && <div className="assistant-actions">{QUICK_ACTIONS.map(([label, prompt]) => <button key={label} onClick={() => sendMessage(null, prompt)}>{label}</button>)}</div>}</article>)}
      {sending && <article className="assistant-message assistant"><small>ASSISTANT</small><p>Je prépare ma réponse…</p></article>}
      <div ref={endRef}/>
    </div>
    <form className="assistant-chat-form" onSubmit={sendMessage}>
      <textarea rows={2} maxLength={1600} value={input} onChange={event => setInput(event.target.value)} placeholder="Écris à cet agent…" disabled={sending || loading || !conversationId}/>
      <button className="primary" type="submit" disabled={sending || loading || !conversationId || !input.trim()}><Send size={16}/> Envoyer</button>
    </form>
    <VoiceAssistantControls
      disabled={sending || loading || !conversationId}
      onTranscript={transcript => setInput(current => current ? current + " " + transcript : transcript)}
      reply={[...messages].reverse().find(item => item.role === "assistant")?.content || ""}
    />
    {notice && <p className="assistant-notice" role="status">{notice}</p>}
    <p className="assistant-security"><LockKeyhole size={13}/> Conversation privée · accès OWNER actif requis · actions sensibles soumises à validation</p>
  </section>;
}
