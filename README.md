# CENTRAL BLOMP

Plateforme indépendante de stockage, de mémoire et de coordination IA. CENTRAL BLOMP possède son propre projet Supabase et ne fusionne ni ses identités ni ses données avec CASH ZONE.

## Décisions validées
- Indépendance complète vis-à-vis de CASH ZONE.
- Supabase comme canal exclusif de communication inter-systèmes, via des interfaces serveur explicitement autorisées.
- IA centrale coordonnant ses propres agents spécialisés et leurs assistants.
- Stockage extensible via plusieurs comptes/fournisseurs Blomp.
- Interfaces web responsive ; accès mobile via navigateur.
- Autonomie supervisée : approbation OWNER pour toute action sensible.

## État opérationnel revalidé au 11 décembre 2026

### Backend Supabase
- Projet dédié `central-blump`, région `eu-west-3`, état `ACTIVE_HEALTHY`.
- 9 agents et 7 assistants sont enregistrés ; les 16 sont au statut `planned`. Aucun runtime d'agent autonome n'est déclaré actif.
- 0 adhésion OWNER active et 1 invitation OWNER en attente. L'accès aux fonctions sensibles exige une session OWNER et une authentification MFA AAL2.
- 0 compte de stockage, 0 fichier et 0 tâche de stockage dans `blump_private`.
- Les fonctions Edge `central-assistant`, `blomp-storage-manager`, `claim-owner-invite` et `octopus-integration-status` sont déployées. Leur présence ne signifie pas que les fournisseurs externes sont connectés.
- `central-assistant` exige une configuration IA serveur autorisée (`AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`) et un OWNER AAL2.
- `blomp-storage-manager` garde les écritures désactivées tant qu'un compte n'a pas passé le test de connexion et le test aller-retour chiffré.

### Sécurité et performance
- Aucun problème critique n'a été remonté par les contrôles Supabase au moment de la vérification.
- Les tables applicatives inspectées ont RLS activé. Les fonctions RPC sensibles utilisent un `search_path` vide et vérifient les droits OWNER/AAL2 ; l'exécution anonyme de ces RPC est refusée.
- Les RPC `SECURITY DEFINER` appelables par des utilisateurs authentifiés sont protégées par des contrôles OWNER/AAL2 ; `request_blump_owner_access` ne crée qu'une adhésion au statut `invited`. Les tables `blump_private` n'accordent pas l'usage de schéma aux rôles `anon` et `authenticated`.
- Les 3 clés étrangères sans index signalées ont reçu des index dédiés dans la migration `20261211121831_add_central_blump_foreign_key_indexes`. L'advisor ne signale plus de clé étrangère non indexée. Les index encore marqués « inutilisés » sont conservés : les tables concernées sont vides ou très peu utilisées, et il ne faut pas les supprimer avant d'avoir des métriques réelles.

### Interface web et déploiement
- Le site de production `https://central-blump.vercel.app/` répond HTTP 200 ; le dernier déploiement Vercel contrôlé sur `main` est `READY`.
- Le projet Vercel sert une interface Vite statique qui communique directement avec Supabase. Il ne déclare pas de route Vercel `/api/health` : un 404 sur cette URL n'est donc pas, à lui seul, une panne de l'application.
- Les dossiers et compteurs de démonstration ne sont pas un inventaire de fichiers Blomp. Aucune synchronisation de fichiers n'est déclarée opérationnelle.
- Le badge `MODE DÉMO` est affiché dans l'interface tant que le stockage Blomp et les agents IA n'ont pas été validés de bout en bout.
- Aucun groupe d'erreurs runtime Vercel n'a été trouvé sur les dernières 24 heures.

### Étapes nécessaires avant l'activation réelle
1. Ouvrir le lien d'invitation OWNER depuis le compte e-mail invité, puis vérifier l'adhésion OWNER.
2. Enrôler un facteur TOTP et obtenir une session AAL2.
3. Configurer un fournisseur IA et sa clé exclusivement côté serveur, en respectant la politique zéro dépense.
4. Ajouter les identifiants S3/Blomp dans le panneau sécurisé, tester le bucket, puis vérifier l'écriture, la lecture, le déchiffrement et la suppression du fichier témoin.
5. N'affecter les espaces de stockage et n'activer les écritures qu'après réussite de tous les contrôles.

**Indépendance des projets :** CENTRAL BLOMP et CASH ZONE restent séparés. Aucune donnée ni migration CASH ZONE ne doit être déplacée vers CENTRAL BLOMP.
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
- `supabase/` : migrations et fonctions Edge du projet CENTRAL BLOMP.
- `docs/` : architecture, sécurité et plan de réalisation.
- `database/schema.sql` : ancien brouillon remplacé par les migrations versionnées.

**Important :** ne jamais appliquer une migration CENTRAL BLOMP à la base CASH ZONE. Les deux projets Supabase doivent rester séparés. Les agents CASH ZONE ne sont pas hébergés dans CENTRAL BLOMP.
