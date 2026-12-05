import { useEffect, useState } from "react";
import { LockKeyhole, Plus, ShieldCheck, Cloud, RefreshCw, HardDrive } from "lucide-react";
import { supabase, supabaseConfigured } from "./supabase";

const NAMESPACES = ["IA_MEMORY", "BACKUP", "DEVELOPMENT", "AGENTS_IA", "OWNER", "DATA_ARCHIVES"];

export default function BlompStoragePanel() {
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState("");
  const [ownerStatus, setOwnerStatus] = useState("checking");
  const [mfaReady, setMfaReady] = useState(false);
  const [factorId, setFactorId] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [totpSecret, setTotpSecret] = useState("");
  const [accounts, setAccounts] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [settings, setSettings] = useState({ writes_enabled: false, ai_memory_writes_enabled: false });
  const [label, setLabel] = useState("");
  const [bucket, setBucket] = useState("");
  const [accessKeyId, setAccessKeyId] = useState("");
  const [secretAccessKey, setSecretAccessKey] = useState("");
  const [routeSelections, setRouteSelections] = useState({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabaseConfigured || !supabase) return undefined;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => { if (alive) setSession(data.session); });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    let alive = true;
    if (!session?.user?.id || !supabase) {
      setOwnerStatus("signed-out");
      setMfaReady(false);
      return undefined;
    }
    setOwnerStatus("checking");
    supabase.rpc("is_blump_owner").then(({ data, error: checkError }) => {
      if (!alive) return;
      if (checkError) setOwnerStatus("error");
      else setOwnerStatus(data === true ? "active" : "pending");
    });
    return () => { alive = false; };
  }, [session?.user?.id]);

  useEffect(() => {
    let alive = true;
    if (!session?.user?.id || ownerStatus !== "active" || !supabase) return undefined;
    const checkMfa = async () => {
      try {
        const { data: aal, error: aalError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aalError) throw aalError;
        if (aal?.currentLevel === "aal2") {
          if (alive) setMfaReady(true);
          return;
        }
        const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
        if (factorsError) throw factorsError;
        const verified = [...(factors?.totp || []), ...(factors?.phone || [])].find(item => item.status === "verified");
        if (alive) {
          setMfaReady(false);
          setFactorId(verified?.id || "");
          setNotice(verified
            ? "Un facteur MFA est déjà configuré. Lance la vérification pour ouvrir le coffre."
            : "Configure une authentification TOTP pour protéger les comptes de stockage.");
        }
      } catch (err) {
        if (alive) setError(err?.message || "Vérification MFA indisponible.");
      }
    };
    checkMfa();
    return () => { alive = false; };
  }, [session?.user?.id, ownerStatus]);

  async function sendLoginLink(event) {
    event.preventDefault();
    if (!supabase || busy || !email.trim()) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin }
      });
      if (authError) throw authError;
      setNotice("Lien de connexion envoyé. Ouvre l’e-mail sur cet appareil.");
    } catch (err) {
      setError(err?.message || "Envoi du lien impossible.");
    } finally { setBusy(false); }
  }

  async function claimInvite() {
    if (!supabase || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("claim-owner-invite", { body: {} });
      if (invokeError) {
        let detail = invokeError.message || "Invitation indisponible.";
        if (invokeError.context instanceof Response) {
          const result = await invokeError.context.json();
          if (typeof result?.error === "string") detail = result.error;
        }
        throw new Error(detail);
      }
      if (data?.ok !== true) throw new Error("Invitation OWNER non validée.");
      const { data: allowed, error: verifyError } = await supabase.rpc("is_blump_owner");
      if (verifyError || allowed !== true) throw new Error("Le rôle OWNER n'est pas encore visible. Recharge la page.");
      setOwnerStatus("active");
      setNotice("Invitation OWNER réclamée. Active maintenant le MFA pour accéder au stockage.");
    } catch (err) {
      setError(err?.message || "Impossible de réclamer l’invitation.");
    } finally { setBusy(false); }
  }

  async function startTotpEnrollment() {
    if (!supabase || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "CENTRAL BLUMP OWNER"
      });
      if (enrollError) throw enrollError;
      setFactorId(data.id);
      setQrCode(data.totp?.qr_code || "");
      setTotpSecret(data.totp?.secret || "");
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: data.id });
      if (challengeError) throw challengeError;
      setChallengeId(challenge.id);
      setNotice("Scanne le QR code avec ton application d’authentification, puis saisis le code.");
    } catch (err) {
      setError(err?.message || "Création du facteur MFA impossible.");
    } finally { setBusy(false); }
  }

  async function startMfaChallenge() {
    if (!supabase || !factorId || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { data, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
      if (challengeError) throw challengeError;
      setChallengeId(data.id);
      setNotice("Saisis le code à 6 chiffres de ton application d’authentification.");
    } catch (err) {
      setError(err?.message || "Défi MFA impossible.");
    } finally { setBusy(false); }
  }

  async function verifyMfa() {
    if (!supabase || !factorId || !challengeId || !/^\d{6,8}$/.test(mfaCode.trim()) || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const { error: verifyError } = await supabase.auth.mfa.verify({ factorId, challengeId, code: mfaCode.trim() });
      if (verifyError) throw verifyError;
      const { data: aal, error: aalError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalError) throw aalError;
      if (aal?.currentLevel !== "aal2") throw new Error("La session n’a pas atteint AAL2.");
      setMfaReady(true); setChallengeId(""); setMfaCode(""); setQrCode(""); setTotpSecret("");
      setNotice("MFA AAL2 validé. Le coffre de stockage est accessible.");
    } catch (err) {
      setMfaReady(false);
      setError(err?.message || "Code MFA incorrect.");
    } finally { setBusy(false); }
  }

  async function invoke(body) {
    if (!supabase || !mfaReady) throw new Error("Une session OWNER AAL2 est requise.");
    const { data, error: invokeError } = await supabase.functions.invoke("blomp-storage-manager", { body });
    if (invokeError) {
      let detail = invokeError.message || "Opération de stockage impossible.";
      if (invokeError.context instanceof Response) {
        const result = await invokeError.context.json();
        if (typeof result?.error === "string") detail = result.error;
      }
      throw new Error(detail);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  }

  async function refresh() {
    setBusy(true); setError("");
    try {
      const data = await invoke({ action: "list" });
      setAccounts(data.accounts || []);
      setRoutes(data.routes || []);
      setSettings(data.settings || { writes_enabled: false, ai_memory_writes_enabled: false });
      setNotice("Inventaire Blomp actualisé.");
    } catch (err) {
      setError(err?.message || "Inventaire indisponible.");
    } finally { setBusy(false); }
  }

  useEffect(() => {
    if (mfaReady) refresh();
  }, [mfaReady]);

  async function addAccount(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const data = await invoke({ action: "add", label, bucket, accessKeyId, secretAccessKey });
      setAccounts(current => [data.account, ...current]);
      setLabel(""); setBucket(""); setAccessKeyId(""); setSecretAccessKey("");
      setNotice(data.message || "Compte Blomp ajouté.");
    } catch (err) {
      setError(err?.message || "Ajout du compte impossible.");
      setSecretAccessKey("");
    } finally { setBusy(false); }
  }

  async function accountAction(action, accountId) {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const data = await invoke({ action, accountId });
      setNotice(data.message || "Opération terminée.");
      await refresh();
    } catch (err) {
      setError(err?.message || "Opération impossible.");
    } finally { setBusy(false); }
  }

  async function setRoute(accountId) {
    const namespace = routeSelections[accountId];
    if (!namespace || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await invoke({ action: "set-route", accountId, namespace });
      setNotice("Espace affecté. Les écritures restent désactivées jusqu’à validation de toute la configuration.");
      await refresh();
    } catch (err) {
      setError(err?.message || "Affectation impossible.");
    } finally { setBusy(false); }
  }

  async function setWritePolicy(aiMemoryWritesEnabled) {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const data = await invoke({ action: "set-writes", writesEnabled: true, aiMemoryWritesEnabled });
      setSettings(data);
      setNotice("Politique d’écriture activée après vérification de tous les espaces.");
    } catch (err) {
      setError(err?.message || "Activation refusée.");
    } finally { setBusy(false); }
  }

  if (!supabaseConfigured || !supabase) return <section className="assistant-panel"><h2>Supabase indisponible</h2><p>Configure le projet CENTRAL BLUMP avant de connecter le stockage.</p></section>;

  if (!session) return <section className="assistant-panel">
    <div className="assistant-heading"><span><LockKeyhole size={18}/></span><div><h2>Connexion OWNER</h2><p>Connecte le compte propriétaire pour gérer les comptes Blomp de CENTRAL BLUMP.</p></div></div>
    <form className="assistant-login" onSubmit={sendLoginLink}>
      <label htmlFor="central-storage-email">Adresse e-mail</label>
      <input id="central-storage-email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="Ton adresse e-mail"/>
      <button className="primary" type="submit" disabled={busy}>{busy ? "Envoi…" : "Recevoir un lien sécurisé"}</button>
    </form>
    {notice && <p className="assistant-notice" role="status">{notice}</p>}
    {error && <p className="assistant-notice error" role="alert">{error}</p>}
  </section>;

  if (ownerStatus !== "active") return <section className="assistant-panel">
    <div className="assistant-heading"><span><LockKeyhole size={18}/></span><div><h2>Activation OWNER requise</h2><p>{ownerStatus === "checking" ? "Vérification…" : "Ton compte est connecté, mais le rôle OWNER n’est pas encore actif."}</p></div></div>
    {ownerStatus === "pending" && <button className="primary" onClick={claimInvite} disabled={busy}>Réclamer l’invitation OWNER</button>}
    <button className="text-button" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
    {notice && <p className="assistant-notice" role="status">{notice}</p>}
    {error && <p className="assistant-notice error" role="alert">{error}</p>}
  </section>;

  if (!mfaReady) return <section className="assistant-panel">
    <div className="assistant-heading"><span><ShieldCheck size={18}/></span><div><h2>Protection MFA AAL2</h2><p>Le coffre ne s’ouvre qu’après une authentification renforcée.</p></div></div>
    {!factorId && <button className="primary" onClick={startTotpEnrollment} disabled={busy}>Configurer une application TOTP</button>}
    {factorId && !challengeId && <button className="primary" onClick={startMfaChallenge} disabled={busy}>Recevoir un défi MFA</button>}
    {qrCode && <div className="storage-qr"><img src={qrCode} alt="QR code d'inscription MFA"/><p>Si le QR code ne fonctionne pas, saisis cette clé dans ton application : <strong>{totpSecret}</strong></p></div>}
    {challengeId && <div className="assistant-login"><label htmlFor="central-storage-mfa">Code MFA</label><input id="central-storage-mfa" inputMode="numeric" autoComplete="one-time-code" value={mfaCode} onChange={event => setMfaCode(event.target.value.replace(/\D/g, "").slice(0, 8))} maxLength={8}/><button className="primary" onClick={verifyMfa} disabled={busy || !/^\d{6,8}$/.test(mfaCode.trim())}>Valider le code</button></div>}
    {notice && <p className="assistant-notice" role="status">{notice}</p>}
    {error && <p className="assistant-notice error" role="alert">{error}</p>}
  </section>;

  return <section className="assistant-panel storage-panel">
    <div className="assistant-heading"><span><HardDrive size={18}/></span><div><h2>Comptes Blomp sécurisés</h2><p>Les identifiants sont chiffrés et conservés dans Supabase Vault. Aucun secret n’est envoyé au navigateur après l’enregistrement.</p></div><button className="text-button" onClick={refresh} disabled={busy}><RefreshCw size={15}/> Actualiser</button></div>

    <form className="storage-add-form" onSubmit={addAccount}>
      <h3><Plus size={16}/> Ajouter un compte Blomp</h3>
      <div className="storage-form-grid">
        <label>Nom du compte<input required value={label} onChange={event => setLabel(event.target.value)} placeholder="Blomp IA"/></label>
        <label>Nom du bucket<input required value={bucket} onChange={event => setBucket(event.target.value)} placeholder="mon-bucket-blomp"/></label>
        <label>Access Key ID<input required autoComplete="off" value={accessKeyId} onChange={event => setAccessKeyId(event.target.value)} placeholder="Identifiant S3"/></label>
        <label>Secret Access Key<input required type="password" autoComplete="new-password" value={secretAccessKey} onChange={event => setSecretAccessKey(event.target.value)} placeholder="Clé secrète S3"/></label>
      </div>
      <button className="primary" type="submit" disabled={busy || !label.trim() || !bucket.trim() || !accessKeyId.trim() || !secretAccessKey}>Enregistrer dans le coffre chiffré</button>
      <p className="storage-note">Le compte doit être créé au préalable chez Blomp. Ne colle jamais ces clés dans le chat.</p>
    </form>

    <div className="storage-list-heading"><h3>Comptes enregistrés</h3><span>{accounts.length} compte(s)</span></div>
    {accounts.length === 0 && <p className="assistant-muted">Aucun compte Blomp n’est encore connecté.</p>}
    {accounts.map(account => {
      const currentRoutes = routes.filter(route => route.storage_account_id === account.id);
      return <article className="storage-account-card" key={account.id}>
        <div className="storage-account-title"><div><Cloud size={18}/><strong>{account.label}</strong><small>{account.bucket} · {account.provider}</small></div><span className={"storage-status " + account.status}>{account.status}</span></div>
        <p>Test connexion : {account.last_verified_at ? new Date(account.last_verified_at).toLocaleString("fr-FR") : "non effectué"} · Test aller-retour : {account.roundtrip_verified_at ? "validé" : "non validé"}</p>
        <div className="storage-actions">
          <button className="secondary-button" onClick={() => accountAction("test", account.id)} disabled={busy}>Tester la connexion</button>
          <button className="secondary-button" onClick={() => accountAction("verify-roundtrip", account.id)} disabled={busy}>Tester écriture / lecture</button>
          <button className="text-button" onClick={() => accountAction("disable", account.id)} disabled={busy}>Désactiver</button>
        </div>
        <div className="storage-route-row">
          <select value={routeSelections[account.id] || ""} onChange={event => setRouteSelections(old => ({ ...old, [account.id]: event.target.value }))}>
            <option value="">Affecter à un espace…</option>
            {NAMESPACES.map(namespace => <option value={namespace} key={namespace}>{namespace}</option>)}
          </select>
          <button className="secondary-button" onClick={() => setRoute(account.id)} disabled={busy || !routeSelections[account.id]}>Affecter</button>
        </div>
        {currentRoutes.length > 0 && <small>Espaces : {currentRoutes.map(route => route.namespace).join(", ")}</small>}
      </article>;
    })}

    <div className="storage-policy">
      <div><strong>Écritures de stockage</strong><small>{settings.writes_enabled ? "Activées" : "Désactivées — mode sûr"}</small></div>
      <button className="primary" onClick={() => setWritePolicy(false)} disabled={busy || settings.writes_enabled}>Activer après validation des espaces</button>
      <button className="secondary-button" onClick={() => setWritePolicy(true)} disabled={busy || !settings.writes_enabled || settings.ai_memory_writes_enabled}>Activer aussi la mémoire IA</button>
    </div>

    {notice && <p className="assistant-notice" role="status">{notice}</p>}
    {error && <p className="assistant-notice error" role="alert">{error}</p>}
    <p className="storage-note">Les écritures restent désactivées tant que chaque espace n’a pas un compte actif avec test aller-retour réussi. Désactiver un compte ne supprime ni les fichiers ni les identifiants chiffrés.</p>
  </section>;
}
