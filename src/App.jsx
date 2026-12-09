import { useMemo, useState } from "react";
import AssistantPanel from "./AssistantPanel.jsx";
import BlompStoragePanel from "./BlompStoragePanel.jsx";
import RsiPanel from "./RsiPanel.jsx";
import { Activity, Archive, Bot, Cloud, Database, File, Folder, HardDrive, Home, LockKeyhole, MessageCircle, Plus, Search, Settings, ShieldCheck, Users, WifiOff } from "lucide-react";

const nav = [
  ["Vue générale", Home], ["Fichiers", Folder], ["Comptes stockage", HardDrive],
  ["Agents IA", Bot], ["Discussion IA", MessageCircle], ["Mémoire IA", Database], ["Partages", Users],
  ["RSI Marchés", Activity], ["Archives", Archive], ["Sécurité", ShieldCheck], ["Activité", Activity], ["Paramètres", Settings]
];
const seed = [
  ["00_OWNER", "Documents et paramètres du propriétaire"],
  ["01_IA_CENTRALE", "Instructions, décisions et mémoire centrale"],
  ["02_AGENTS_IA", "Agents spécialisés et sous-agents"],
  ["03_STOCKAGE", "Documents, médias et données"],
  ["04_COMPTES_BLOMP", "Index des comptes de stockage"],
  ["05_MEMOIRES_IA", "Mémoires centrale et spécialisées"],
  ["06_SAUVEGARDES", "Sauvegardes et restaurations"],
  ["07_AUDITS", "Rapports, incidents et contrôles"],
  ["08_PARTAGES", "Espaces partagés et intégrations autorisées"]
].map(([name, description]) => ({ name, description }));

export default function App() {
  const [active, setActive] = useState("Vue générale");
  const [search, setSearch] = useState("");
  const [folders, setFolders] = useState(seed);
  const [message, setMessage] = useState("Démo locale : aucun stockage distant n'est connecté.");
  const visible = useMemo(() => folders.filter(x => (x.name + " " + x.description).toLowerCase().includes(search.toLowerCase())), [folders, search]);

  function createFolder() {
    const name = window.prompt("Nom du dossier à ajouter à la démonstration");
    if (!name?.trim()) return;
    if (folders.some(x => x.name.toLowerCase() === name.trim().toLowerCase())) {
      setMessage("Ce dossier existe déjà."); return;
    }
    setFolders(old => [...old, { name: name.trim(), description: "Dossier de démonstration local" }]);
    setMessage("Dossier ajouté à l'aperçu local uniquement.");
  }

  return <div className="layout">
    <aside className="sidebar">
      <div className="brand"><span className="brand-icon"><Cloud size={23}/></span><span><b>CENTRAL BLUMP</b><small>STORAGE ECOSYSTEM</small></span></div>
      <div className="owner"><span className="avatar">O</span><span><b>OWNER</b><small>Administrateur principal</small></span><i/></div>
      <nav>{nav.map(([label, Icon]) => <button key={label} className={active === label ? "nav-item selected" : "nav-item"} onClick={() => setActive(label)}><Icon size={17}/>{label}</button>)}</nav>
      <div className="side-foot"><LockKeyhole size={15}/> Accès supervisé</div>
    </aside>
    <main className="main">
      <header className="top"><div className="mobile-brand"><Cloud size={19}/> CENTRAL BLUMP</div><div className="breadcrumb">Espace OWNER <span>/</span> {active}</div><span className="demo-pill"><i/> MODE DÉMO</span></header>
      <section className="hero"><div><p className="eyebrow">ÉCOSYSTÈME INDÉPENDANT</p><h1>{active}</h1><p className="sub">Stockage, mémoire et coordination dans un espace unique.</p></div><div className="hero-art"><Cloud size={34}/></div></section>
      <div className="notice"><WifiOff size={17}/><span>{message}</span></div>
      {active === "Discussion IA" ? <AssistantPanel /> : active === "Comptes stockage" ? <BlompStoragePanel /> : active === "RSI Marchés" ? <RsiPanel /> : <>
        <section className="stats">
          <article><span>Comptes connectés</span><b>0</b><small>À configurer</small></article>
          <article><span>Stockage vérifié</span><b>—</b><small>Aucune mesure fournisseur</small></article>
          <article><span>Agents actifs</span><b>0</b><small>Non initialisés</small></article>
          <article><span>Contrôle</span><b className="green">Supervisé</b><small>Validation OWNER requise</small></article>
        </section>
        <section className="section-title"><div><h2>{active === "Fichiers" ? "Espaces de fichiers" : "Structure logique centrale"}</h2><p>Organisation proposée — les dossiers ne sont pas encore créés chez Blomp.</p></div><button className="primary" onClick={createFolder}><Plus size={16}/> Nouveau dossier</button></section>
        <div className="toolbar"><label className="search"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher un dossier..."/></label><span>{visible.length} espaces</span></div>
        <section className="folder-grid">{visible.map(folder => <article className="folder-card" key={folder.name}><div className="folder-icon"><Folder size={21}/></div><div className="folder-name">{folder.name}</div><p>{folder.description}</p><small>Emplacement non connecté</small></article>)}</section>
        <footer> CENTRAL BLUMP · Socle initial · Aucun accès externe actif </footer>
      </>}
    </main>
  </div>;
}
