import { useEffect, useState } from "react";
import AssistantPanel from "./AssistantPanel.jsx";
import BlompStoragePanel from "./BlompStoragePanel.jsx";
import RsiPanel from "./RsiPanel.jsx";
import { supabase, supabaseConfigured } from "./supabase";
import { Activity, Archive, Bot, Cloud, Database, Folder, HardDrive, Home, LockKeyhole, MessageCircle, Settings, ShieldCheck, Users, WifiOff } from "lucide-react";

const nav = [
  ["Vue générale", Home], ["Fichiers", Folder], ["Comptes stockage", HardDrive],
  ["Agents IA", Bot], ["Discussion IA", MessageCircle], ["Mémoire IA", Database], ["Partages", Users],
  ["Archives", Archive], ["Sécurité", ShieldCheck], ["Activité", Activity], ["Analyse RSI", Activity], ["Paramètres", Settings]
];

export default function App() {
  const [active, setActive] = useState("Vue générale");
  const [session, setSession] = useState(null);
  const [ownerStatus, setOwnerStatus] = useState("checking");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabaseConfigured || !supabase) {
      setOwnerStatus("unconfigured");
      return undefined;
    }
    let alive = true;
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!alive) return;
      if (sessionError) setError("Impossible de lire la session CENTRAL BLOMP.");
      setSession(data?.session || null);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (alive) {
        setSession(nextSession);
        setNotice("");
        setError("");
      }
    });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    let alive = true;
    if (!session?.user?.id || !supabase) {
      setOwnerStatus(supabaseConfigured ? "signed-out" : "unconfigured");
      return undefined;
    }
    setOwnerStatus("checking");
    supabase.rpc("is_blump_owner").then(({ data, error: checkError }) => {
      if (alive) setOwnerStatus(checkError ? "error" : data === true ? "active" : "pending");
    });
    return () => { alive = false; };
  }, [session?.user?.id, session?.access_token]);

  async function sendLoginLink(event) {
    event.preventDefault();
    if (!supabase || busy || !email.trim()) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: email.trim(), options: { emailRedirectTo: window.location.origin }
      });
      if (authError) throw authError;
      setNotice("Lien sécurisé envoyé. Ouvre-le sur cet appareil, puis reviens ici.");
    } catch (err) {
      setError(err?.message || "Envoi du lien de connexion impossible.");
    } finally { setBusy(false); }
  }

  async function claimOwnerInvite() {
    if (!supabase || busy || !session) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("claim-owner-invite", { body: {} });
      if (invokeError) {
        let detail = invokeError.message || "Invitation OWNER indisponible.";
        if (invokeError.context instanceof Response) {
          const result = await invokeError.context.json();
          if (typeof result?.error === "string") detail = result.error;
        }
        throw new Error(detail);
      }
      if (data?.ok !== true) throw new Error("L'invitation OWNER n'a pas été validée.");
      const { data: allowed, error: verifyError } = await supabase.rpc("is_blump_owner");
      if (verifyError || allowed !== true) throw new Error("Le rôle OWNER n'est pas encore confirmé. Recharge la page.");
      setOwnerStatus("active");
      setNotice("Accès OWNER CENTRAL BLOMP activé pour cette session.");
    } catch (err) {
      setError(err?.message || "Impossible de réclamer l'invitation. Vérifie que cette session utilise l'adresse e-mail invitée.");
    } finally { setBusy(false); }
  }

  const ownerLabel = ownerStatus === "active" ? "OWNER actif" :
    ownerStatus === "pending" ? "Invitation à réclamer" :
    ownerStatus === "signed-out" ? "Non connecté" :
    ownerStatus === "checking" ? "Vérification…" : "Non vérifié";

  return <div className="layout">
    <aside className="sidebar">
      <div className="brand"><span className="brand-icon"><Cloud size={23}/></span><span><b>CENTRAL BLOMP</b><small>STORAGE ECOSYSTEM</small></span></div>
      <div className="owner"><span className="avatar">O</span><span><b>ESPACE OWNER</b><small>{ownerLabel}</small></span><i/></div>
      <nav>{nav.map(([label, Icon]) => <button key={label} className={active === label ? "nav-item selected" : "nav-item"} onClick={() => setActive(label)}><Icon size={17}/>{label}</button>)}</nav>
      <div className="side-foot"><LockKeyhole size={15}/> Accès supervisé</div>
    </aside>
    <main className="main">
      <header className="top"><div className="mobile-brand"><Cloud size={19}/> CENTRAL BLOMP</div><div className="breadcrumb">Espace sécurisé <span>/</span> {active}</div><span className="demo-pill demo-pill--demo" title="Les intégrations externes ne sont pas encore validées"><i/> MODE DÉMO</span></header>
      <section className="hero"><div><p className="eyebrow">ÉCOSYSTÈME INDÉPENDANT</p><h1>{active}</h1><p className="sub">Stockage, mémoire et coordination dans un espace unique.</p></div><div className="hero-art"><Cloud size={34}/></div></section>

      {active === "Discussion IA" ? <AssistantPanel /> : active === "Comptes stockage" ? <BlompStoragePanel /> : active === "Analyse RSI" ? <RsiPanel /> : active === "Vue générale" ? <>
        <section className="stats">
          <article><span>Connexion</span><b>{session ? "Établie" : "À établir"}</b><small>Session Supabase</small></article>
          <article><span>Accès OWNER</span><b>{ownerStatus === "active" ? "Actif" : "En attente"}</b><small>Vérification serveur</small></article>
          <article><span>Stockage Blomp</span><b>À vérifier</b><small>Après connexion OWNER + MFA</small></article>
          <article><span>Agents IA</span><b>À initialiser</b><small>Pas encore de runtime autonome actif</small></article>
        </section>
        <section className="assistant-panel">
          <div className="assistant-heading"><span><ShieldCheck size={18}/></span><div><h2>Accès propriétaire CENTRAL BLOMP</h2><p>Connecte-toi avec l'adresse e-mail qui a reçu l'invitation OWNER. Le même compte sera partagé entre tes appareils.</p></div></div>
          {!supabaseConfigured ? <p className="assistant-notice error">Configuration Supabase absente. Aucun accès ne peut être vérifié.</p> :
            !session ? <form className="assistant-login" onSubmit={sendLoginLink}>
              <label htmlFor="central-owner-email">Adresse e-mail invitée</label>
              <input id="central-owner-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="Adresse e-mail du compte OWNER"/>
              <button className="primary" type="submit" disabled={busy}>{busy ? "Envoi…" : "Recevoir un lien sécurisé"}</button>
            </form> :
            <div className="assistant-actions">
              {ownerStatus === "pending" && <button className="primary" onClick={claimOwnerInvite} disabled={busy}>{busy ? "Vérification…" : "Réclamer l'invitation OWNER"}</button>}
              {ownerStatus === "active" && <button className="primary" onClick={() => setActive("Comptes stockage")}>Ouvrir les comptes Blomp</button>}
              <button className="text-button" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
            </div>}
          {notice && <p className="assistant-notice" role="status">{notice}</p>}
          {error && <p className="assistant-notice error" role="alert">{error}</p>}
        </section>
        <section className="section-title"><div><h2>Prochaines connexions</h2><p>Les modules ne sont déclarés opérationnels qu'après un test réel.</p></div></section>
        <section className="folder-grid">
          <article className="folder-card"><div className="folder-icon"><HardDrive size={21}/></div><div className="folder-name">Comptes Blomp</div><p>Connexion S3, chiffrement et test aller-retour.</p><button className="text-button" onClick={() => setActive("Comptes stockage")}>Ouvrir le module</button></article>
          <article className="folder-card"><div className="folder-icon"><Bot size={21}/></div><div className="folder-name">Agents IA</div><p>7 agents et leurs assistants sont enregistrés, mais leur exécution autonome reste à mettre en service.</p><button className="text-button" onClick={() => setActive("Discussion IA")}>Ouvrir les discussions</button></article>
          <article className="folder-card"><div className="folder-icon"><Database size={21}/></div><div className="folder-name">Mémoire centrale</div><p>Les espaces de mémoire seront reliés après validation du stockage et des règles d'accès.</p></article>
        </section>
      </> : <>
        <div className="notice"><WifiOff size={17}/><span>Ce module n'est pas encore relié à un service de données réel. Aucun dossier, fichier ou compteur fictif n'est affiché.</span></div>
        <section className="assistant-panel">
          <div className="assistant-heading"><span><LockKeyhole size={18}/></span><div><h2>Module en préparation</h2><p>{active} sera activé après raccordement au backend, tests de permissions et validation OWNER.</p></div></div>
          <button className="primary" onClick={() => setActive("Vue générale")}>Retour à la vue générale</button>
        </section>
      </>}
      <footer>CENTRAL BLOMP · Données réelles uniquement · Actions sensibles soumises à validation OWNER</footer>
    </main>
  </div>;
}
