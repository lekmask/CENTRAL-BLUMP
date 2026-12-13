# Contrat de passerelle BLOMP ↔ CASH ZONE — étape 1

**Statut :** bibliothèque de validation et tests locaux uniquement. Ce n'est pas encore une passerelle déployée.

## Enveloppe version 1

Chaque demande est signée par CASH ZONE et adressée à BLOMP :

- `schema_version`, `message_id`, `idempotency_key`, `correlation_id`
- `source_system=CASH_ZONE`, `destination_system=BLOMP`
- `message_type` et `requested_capability` liés par une liste blanche
- `created_at`, `expires_at`, `nonce`
- `signature_kid`, `payload`, `signature`

La signature Ed25519 couvre une sérialisation JSON canonique à clés triées, avec le champ `signature` exclu et `signature_kid` inclus. La clé publique brute est encodée en base64url (32 octets) ; la signature fait 64 octets.

## Capacités autorisées au démarrage

| Message | Capacité |
|---|---|
| `storage.inventory.request` | `storage.inventory.read` |
| `storage.health.request` | `storage.health.read` |
| `backup.status.request` | `backup.status.read` |
| `agent.task.request` | `agent.task.readonly` |
| `audit.report.request` | `audit.report.read` |

Aucun type de suppression, paiement, retrait, écriture de wallet, modification d'utilisateur, SQL arbitraire ou commande système n'est autorisé.

## Contrôles de validation implémentés

- Route source/destination fixe et schéma strict.
- Liste blanche type/capacité.
- Horloge tolérée à ±60 secondes et durée de vie maximale de 5 minutes.
- Taille de payload maximale de 16 Ko, profondeur maximale de 8 et plafonds d'objets/tableaux.
- Refus des clés sensibles (wallets, transactions, identifiants personnels, secrets, tokens).
- Vérification Ed25519 et détection des modifications après signature.
- Identifiants de clé versionnés via `signature_kid`.

## Tests locaux

11 tests Node passent : signature valide, sérialisation canonique, falsification, expiration, horloge, type/capacité inconnus, mauvaise route, champs financiers/identité, payload trop volumineux, nonce/idempotency invalides et signature malformée.

Commande : `npm test` (le dépôt utilise `node --test`).

## Limites avant tout déploiement

Cette étape ne persiste pas les nonces et ne fournit donc pas encore une protection anti-rejeu durable. Elle ne stocke pas les messages, n'envoie pas de réponse signée, n'appelle pas d'agent, ne crée aucune tâche et ne déploie aucune Edge Function. Ces éléments exigent une migration et un adaptateur serveur supplémentaires, après réconciliation de l'historique de migrations BLOMP.

Aucune clé privée, clé Supabase ou identifiant fournisseur n'est inclus dans le dépôt.


## Étape 2 — anti-rejeu durable préparé (2026-12-13)

La migration candidate `20261213140000_blomp_gateway_nonce_replay_protection.sql` ajoute une table du schéma dédié `gateway_private` dont la clé primaire est `(source_system, signature_kid, nonce_sha256)`. Le nonce brut n'est pas persisté. La fonction atomique `public.claim_blomp_gateway_nonce` insère avec `ON CONFLICT DO NOTHING` : un premier claim retourne `true`, toute répétition retourne `false`. Elle rejette les expirations passées et les TTL supérieurs à cinq minutes. L'exécution est réservée à `service_role`; les rôles `anon` et `authenticated` n'ont aucun accès à la table ou à la fonction.

Le module serveur `apps/api/src/replay-guard.mjs` valide les paramètres, calcule le SHA-256 du nonce et appelle un adaptateur RPC fourni par le serveur. Il échoue fermé si le stockage est absent, en erreur ou retourne une réponse inattendue. Le point d'entrée `apps/api/src/gateway-ingress.mjs` impose l'ordre : vérification Ed25519 réussie, puis claim atomique du nonce, puis autorisation de poursuivre. Ses tests vérifient qu'une signature invalide ne touche jamais le stockage, qu'un doublon bloque le traitement et que l'absence du stockage échoue fermé. Ces modules restent des composants préparatoires : aucun endpoint HTTP n'est encore branché dessus.

**Ordre obligatoire d'intégration :** valider la forme et la signature Ed25519 de l'enveloppe, puis réclamer atomiquement le nonce via un client Supabase service-role exclusivement côté serveur, puis seulement traiter la demande en lecture seule. Ne jamais exposer le client service-role au navigateur.

**Limites restantes :** la migration est une proposition sur branche et n'a pas été appliquée à Supabase ; la fonction RPC n'est pas encore câblée au serveur HTTP/API de production ; aucun adaptateur Supabase réel ni test de concurrence contre PostgreSQL n'a encore été exécuté. La passerelle reste donc non opérationnelle et ne doit pas accepter de messages en production. Une tâche de purge des nonces expirés et un test de concurrence réel sont à prévoir avant activation.
