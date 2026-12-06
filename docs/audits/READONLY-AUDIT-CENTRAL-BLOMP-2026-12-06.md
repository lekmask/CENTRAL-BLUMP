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
