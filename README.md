# CENTRAL-BLUMP

Socle initial de CENTRAL BLUMP — plateforme indépendante de stockage et de coordination IA.

## Décisions validées
- Indépendance complète vis-à-vis de CASH ZONE.
- Supabase comme canal exclusif de communication inter-systèmes.
- IA centrale coordonnant des agents spécialisés.
- Stockage extensible via plusieurs comptes/fournisseurs Blomp.
- Interfaces web et mobile.
- Autonomie supervisée : approbation OWNER pour toute action sensible.

## État actuel
Le dépôt contient le socle applicatif et une interface de démonstration. Aucune connexion Supabase ou Blomp, aucun compte fournisseur, aucun déploiement et aucune opération sur CASH ZONE n'ont été effectués.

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

Copier `.env.example` vers `.env`. Ne jamais committer de secrets. Les clés service_role et Blomp restent exclusivement côté serveur.

## Structure
- `src/` : interface React responsive.
- `apps/api/` : API serveur minimale et règles de validation.
- `docs/` : architecture, sécurité et plan de réalisation.
- `database/schema.sql` : proposition de schéma à auditer avant toute application.

**Important :** ne jamais appliquer le schéma à la base CASH ZONE. Un nouveau projet Supabase CENTRAL BLUMP séparé devra être créé et validé par OWNER avant toute connexion réelle.
