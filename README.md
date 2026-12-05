# CENTRAL-BLUMP

Plateforme indépendante de stockage, de mémoire et de coordination IA. CENTRAL BLUMP possède son propre projet Supabase et ne fusionne ni ses identités ni ses données avec CASH ZONE.

## Décisions validées
- Indépendance complète vis-à-vis de CASH ZONE.
- Supabase comme canal exclusif de communication inter-systèmes, via des interfaces serveur explicitement autorisées.
- IA centrale coordonnant ses propres agents spécialisés et leurs assistants.
- Stockage extensible via plusieurs comptes/fournisseurs Blomp.
- Interfaces web responsive ; accès mobile via navigateur.
- Autonomie supervisée : approbation OWNER pour toute action sensible.

## État vérifié au 5 décembre 2026

### Backend Supabase
- Projet dédié `central-blump`, région `eu-west-3`, état `ACTIVE_HEALTHY`.
- Schéma privé `blump_private` présent ; RLS activé sur les tables applicatives inspectées.
- 7 agents et 7 assistants enregistrés, tous les agents inspectés étant au statut `planned` (aucun agent déclaré actif).
- Fonction Edge `central-assistant` déployée ; elle exige une session authentifiée, une adhésion OWNER active et une configuration serveur de fournisseur IA conforme à la politique zéro dépense.
- Une invitation OWNER est en attente ; aucune adhésion OWNER active n'était enregistrée lors du contrôle.
- Aucun compte de stockage Blomp, fichier, ni tâche de stockage n'était enregistré au moment du contrôle.

### Interface web
- L'interface React est encore majoritairement une démonstration locale : dossiers et compteurs affichés dans les onglets généraux sont des données de démonstration, pas un inventaire Blomp réel.
- Le panneau « Discussion IA » utilise le backend Supabase lorsqu'un OWNER est authentifié et que le fournisseur IA est configuré.
- Le badge « MODE DÉMO » doit rester visible tant que les fonctions de stockage et les agents ne sont pas connectés et testés de bout en bout.
- Aucune synchronisation de fichiers avec Blomp n'est déclarée opérationnelle.

### Intégrations et déploiement
- Supabase est provisionné et plusieurs migrations / fonctions Edge sont déployées.
- Aucun compte Blomp ni secret fournisseur ne doit être considéré comme configuré sans test de connexion et de lecture/écriture.
- Le serveur Node local sous `apps/api` est un socle de politique, pas un moteur de stockage ni un runtime d'agents distant.
- Aucune publication de production de l'interface ne doit être annoncée sans URL vérifiée et recette d'authentification.

## Lancer en local
Prérequis : Node.js 20+.

```bash
npm install
npm run dev
```

API locale (autre terminal) :

```bash
npm run api
```

Copier `.env.example` vers `.env`. Ne jamais committer de secrets. Les clés `service_role` et Blomp restent exclusivement côté serveur.

## Structure
- `src/` : interface React responsive.
- `apps/api/` : API serveur minimale et règles de validation locale.
- `supabase/` : migrations et fonctions Edge du projet CENTRAL BLUMP.
- `docs/` : architecture, sécurité et plan de réalisation.
- `database/schema.sql` : ancien brouillon remplacé par les migrations versionnées.

**Important :** ne jamais appliquer une migration CENTRAL BLUMP à la base CASH ZONE. Les deux projets Supabase doivent rester séparés. Les agents CASH ZONE ne sont pas hébergés dans CENTRAL BLUMP.
