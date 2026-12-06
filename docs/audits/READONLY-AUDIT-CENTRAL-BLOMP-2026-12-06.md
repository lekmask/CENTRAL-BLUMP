# Relevé d'audit en lecture seule — CENTRAL BLOMP et passerelle

Date du relevé : 6 décembre 2026  
Projet Supabase : `central-blump` (`mudinaanjnmzsnqeqfvo`)  
Région : `eu-west-3` — PostgreSQL 17.12 — état `ACTIVE_HEALTHY`  
Branche documentaire : `docs/blomp-core-governance-2026-12-06`

## Portée et garantie

Contrôles SQL en lecture seule, code Edge déployé, statuts GitHub PR et résultats CI. Aucun SQL d'écriture, migration, secret, agent, worker, déploiement, merge ou changement de données n'a été exécuté.

## Résultat de sécurité : exigence AAL2 manquante sur l'assistant central déployé

Le code déployé de `central-assistant` v3 :

- exige un JWT valide et vérifie l'utilisateur via `auth.getUser(token)` ;
- appelle `is_blump_owner()` pour vérifier une adhésion OWNER active ;
- ne vérifie pas le claim AAL2 avant de poursuivre le traitement.

Les fonctions RPC `append_blump_assistant_messages`, `get_blump_agent_prompt` et `get_or_create_blump_assistant_conversation` vérifient également l'adhésion OWNER, mais leurs définitions actuellement déployées ne vérifient pas elles-mêmes le claim AAL2.

La fonction `is_blump_owner()` vérifie seulement l'adhésion OWNER active. Les 3 RPC sont `SECURITY DEFINER` et accessibles à `authenticated`. Les appels RPC directs peuvent donc contourner le contrôle MFA qui serait uniquement placé dans l'Edge Function.

**Priorité élevée :** ne pas considérer l'assistant central comme uniformément protégé par AAL2 tant que le garde-fou n'est pas appliqué et vérifié sur l'Edge Function et chacune des RPC concernées.

### Correctif proposé déjà présent dans GitHub

PR #12 : [Require AAL2 for CENTRAL BLUMP assistant access](https://github.com/lekmask/CENTRAL-BLUMP/pull/12)

- Brouillon ouvert, branche dédiée, aucune revue GitHub enregistrée au relevé.
- CI sur le commit inspecté : succès.
- Ajoute une vérification AAL2 à l'Edge Function et aux trois RPC.
- Le SQL est fourni comme document de revue, pas comme migration appliquée.
- La PR exige un rejeu complet des migrations sur une base jetable avant intégration.
- Aucun changement de production effectué.

## Passerelle BLOMP ↔ CASH ZONE

PR #14 : [Signed gateway protocol and tests](https://github.com/lekmask/CENTRAL-BLUMP/pull/14)

- Brouillon ouvert, CI succès, aucune revue enregistrée.
- Validateur de protocole v1, canonicalisation JSON, signatures Ed25519, allowlist lecture seule, expiration, nonce, idempotency key et refus des champs sensibles.
- 11 tests Node annoncés réussis.
- **Limites déclarées :** pas d'Edge Function `integration-gateway`, pas de persistance des nonces, pas d'ACK/réponse signée, pas de dispatch d'agent, pas de test réel ni de déploiement.
- La passerelle n'est donc pas opérationnelle de bout en bout.

## File durable et runtime d'agents

- PR #8 (runtime central) : ouverte en brouillon ; CI succès.
- PR #9 (contrat de file et worker) : ouverte en brouillon, cible la branche de PR #8 ; CI succès.
- Les deux PR signalent qu'aucune migration de file n'est appliquée à la base actuelle et qu'aucun worker n'est actif.
- Les tests PostgreSQL d'intégration sur leases, concurrence, idempotence transactionnelle, reprises et approbations restent à exécuter sur environnement jetable.
- Aucun agent ou worker ne doit être activé à ce stade.

## Publication GitHub Pages

PR #17 : [Require manual approval before GitHub Pages publication](https://github.com/lekmask/CENTRAL-BLUMP/pull/17)

- Brouillon ouvert, CI succès, aucune revue enregistrée.
- Workflow Pages : build réussi ; job `deploy` explicitement ignoré sur l'événement PR.
- Le déploiement manuel depuis `main` reste soumis à déclenchement distinct et approbation OWNER.
- Aucun site n'a été publié par cette vérification.

## Contrôles de base

- Les cinq fonctions `SECURITY DEFINER` du schéma public accessibles à `authenticated` ont été examinées précédemment ; les fonctions d'accès à l'assistant vérifient OWNER, mais pas toutes AAL2.
- Les tables du schéma privé `blump_private` sont RLS activées et sans policy ; le contrôle des grants ciblés a confirmé l'absence d'accès direct `USAGE` à ce schéma pour `anon` et `authenticated`.
- Les identifiants historiques `central-blump` et `blump_private` ne doivent pas être renommés globalement.
- L'API du dépôt est toujours un scaffold ; l'existence du modèle de données ne prouve pas celle d'un service BLOMP CORE partagé déployé.

## Dépendances et ordre de résolution

1. Rejouer les migrations CENTRAL BLOMP dans une base jetable et vérifier le schéma réel.
2. Revoir PR #12 et valider le garde-fou AAL2 sur tous les points d'entrée.
3. Valider PR #8/#9 et leurs tests PostgreSQL de file durable sans activer de worker.
4. Finaliser l'anti-rejeu persistant, les ACK signés, la persistance et la réconciliation pour PR #14.
5. Tester les contrats inter-projets avec données synthétiques.
6. Valider les contrôles de publication de PR #17.
7. Seulement après toutes les validations, proposer séparément toute activation ou publication.

**État : audit de conception et de sécurité ; aucun changement de production appliqué.**


## Compléments de vérification — PR empilées, stockage et CI

### PR additionnelles découvertes

Les demandes CENTRAL BLOMP ouvertes et en brouillon comprennent aussi :

- [PR #5 — default-deny actions](https://github.com/lekmask/CENTRAL-BLUMP/pull/5) : politique locale qui refuse les actions inconnues et les opérations sensibles.
- [PR #7 — live OWNER access status](https://github.com/lekmask/CENTRAL-BLUMP/pull/7) : remplace les compteurs fictifs par le statut d'accès réel ; CI encore à confirmer.
- [PR #10 — harden queue approval and agent-state guards](https://github.com/lekmask/CENTRAL-BLUMP/pull/10) : exige approbation OWNER, agent actif et capability au moment de l'enqueue et du claim ; corrige les cas de lease nul/expiré et l'expiration des demandes pending.
- [PR #11 — fail closed on Blomp storage audit and metadata writes](https://github.com/lekmask/CENTRAL-BLUMP/pull/11) : traite un blocage de grants sur les tables privées `owner_settings` et `audit_events` par trois RPC privées étroites réservées à `service_role`.
- [PR #16 — persistent OWNER task orchestration](https://github.com/lekmask/CENTRAL-BLUMP/pull/16) : spécification documentaire de l'inbox de tâches, événements append-only, leases, dépendances, prédictions et contrôles OWNER.

Toutes sont ouvertes et en brouillon au relevé ; aucune n'est fusionnée ou déployée.

### Dépendance de gouvernance — PR #9 contre PR #10

Les deux propositions ne sont pas strictement équivalentes :
- PR #9 permet une exemption d'approbation OWNER pour une allowlist d'actions de lecture seule ;
- PR #10 refuse toute exemption et impose une approbation OWNER pour chaque tâche.

Ne pas fusionner ces contrats sans décision explicite et tests de cohérence entre SQL, worker et interface. Le choix le plus prudent est l'approbation systématique jusqu'à validation d'un modèle de délégation read-only, avec identité d'agent, permissions, audit et limites de capacité vérifiés.

### Blocage réel du gestionnaire de stockage

Le relevé des privilèges de production décrit dans PR #11 indique que `service_role` n'a pas de droit direct sur `blump_private.owner_settings`, `blump_private.audit_events` ni la séquence d'audit. Le gestionnaire déployé v1 qui accède directement à ces objets peut donc échouer sur l'inventaire de politique et les écritures d'audit. PR #11 propose des RPC étroites, mais le SQL reste un brouillon non appliqué.

Le patch améliore l'ordre fail-closed, mais plusieurs appels Postgres séparés ne forment pas une transaction unique ; en cas d'échec intermédiaire, une réconciliation reste nécessaire. Le test S3/Blomp réel et le roundtrip restent absents.

### CI documentaire et sauvegardes

La CI du commit d'audit CASH ZONE est confirmée réussie : [run #47713283318](https://github.com/lekmask/Cash-zone/actions/runs/47713283318). Le run du commit documentaire CENTRAL BLOMP n'a pas été retrouvé via le filtre push utilisé ; cela ne prouve pas l'absence de CI.

Les workflows de sauvegarde CASH ZONE existent, mais aucune exécution récente ni artefact de sauvegarde correspondant n'a été retrouvé dans les premières pages consultées. Aucune restauration n'a été lancée.

### Dépendances consolidées

1. Rejouer les migrations CENTRAL BLOMP sur base jetable.
2. Choisir et unifier le contrat d'approbation PR #9/#10.
3. Valider AAL2 sur tous les points d'entrée assistant (PR #12).
4. Tester les RPC stockage privées PR #11 et les cas d'échec/réconciliation.
5. Compléter la passerelle PR #14 avec nonce persistant, ACK signé et déduplication durable.
6. Valider la gouvernance de publication PR #17.
7. Tester PostgreSQL, Blomp S3 et restauration sur environnement isolé.


## Mise à jour du 7 décembre 2026 — Advisor, PR et Vercel

### Supabase CENTRAL
Le dernier relevé Advisor indique :
- 5 fonctions SECURITY DEFINER exécutables par authenticated ;
- 15 tables RLS sans policy explicite ;
- 3 clés étrangères non indexées ;
- 14 index signalés inutilisés.

La vérification ACL des 15 tables RLS sans policy dans le schéma privé blump_private montre uniquement le propriétaire PostgreSQL pour la plupart ; service_role possède des droits sur owner_invites, storage_accounts et storage_routes. Aucun privilège direct anon/authenticated n'a été observé sur ces tables dans le relevé. Cela reste à compléter par des tests de voies d'accès RPC/Edge et par la vérification des grants de schéma.

### PR CENTRAL BLOMP
Les PR #5, #9, #10, #11, #12, #14, #16 et #17 sont toujours ouvertes et en brouillon. Aucune n'est fusionnée au relevé.
- #9 cible la branche feat/central-blump-agent-runtime-core tandis que #10 cible main ; leur contrat d'approbation doit être harmonisé avant toute intégration.
- #11 propose des RPC étroites pour corriger les grants du gestionnaire de stockage ; aucune migration n'a été appliquée.
- #12 propose le contrôle AAL2 de l'assistant ; les tests statiques ne démontrent pas le comportement HTTP/DB réel.
- #14 reste une proposition de passerelle signée ; nonce durable, accusé de réception signé, déduplication et réconciliation restent des critères de preuve.
- #16 reste un brouillon d'orchestration OWNER ; aucun worker ne doit être considéré activé sur cette seule base.
- #17 reste un brouillon de publication manuelle.

### Vercel CENTRAL
Le déploiement de production le plus récent consulté est en ERROR, code git_info_fail, sur le commit 1b350f3f677ffd6dcf03a2db65d29810579ff199. Les journaux de build disponibles n'ont fourni aucun événement exploitable. Aucun redéploiement, alias, rollback ou changement de production n'a été exécuté.

### Garde-fou
Aucun merge, migration, déploiement, activation de worker, écriture de stockage ou modification de secret n'a été réalisé. Les noms techniques historiques CENTRAL-BLUMP / central-blump / blump_private sont conservés ; aucune opération de renommage global.
