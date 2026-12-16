# Contrat de passerelle BLOMP ↔ CASH ZONE — étapes préparatoires

**Statut :** protocole signé, protection anti-rejeu et endpoint de vérification préparatoires sur branches de pull request. Aucune passerelle n'est déployée ni autorisée à exécuter des capacités réelles.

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

## Contrôles de validation

- Route source/destination fixe et schéma strict.
- Liste blanche type/capacité.
- Horloge tolérée à ±60 secondes et durée de vie maximale de 5 minutes.
- Taille de payload maximale de 16 Ko, profondeur maximale de 8 et plafonds d'objets/tableaux.
- Refus des clés sensibles (wallets, transactions, identifiants personnels, secrets, tokens).
- Vérification Ed25519 et détection des modifications après signature.
- Identifiants de clé versionnés via `signature_kid`.

## Anti-rejeu durable — proposition de migration

La migration candidate `20261213140000_blomp_gateway_nonce_replay_protection.sql` ajoute une table du schéma dédié `gateway_private` dont la clé primaire est `(source_system, signature_kid, nonce_sha256)`. Le nonce brut n'est pas persisté. La fonction atomique `public.claim_blomp_gateway_nonce` insère avec `ON CONFLICT DO NOTHING` : un premier claim retourne `true`, toute répétition retourne `false`. Elle rejette les expirations passées et les TTL supérieurs à cinq minutes. L'exécution est réservée à `service_role`; les rôles `anon` et `authenticated` n'ont aucun accès à la table ou à la fonction.

Le module `apps/api/src/replay-guard.mjs` calcule le SHA-256 du nonce et appelle l'adaptateur RPC fourni par le serveur. Il échoue fermé si le stockage est absent, en erreur ou retourne une réponse inattendue. `apps/api/src/gateway-ingress.mjs` impose l'ordre : vérification Ed25519 réussie, puis claim atomique du nonce.

## Endpoint HTTP préparatoire

`POST /gateway/ingress` relie le serveur Node à ces modules. Le client Supabase `service_role` est créé exclusivement côté serveur à partir de `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY`. Les clés publiques sont chargées depuis `BLOMP_GATEWAY_PUBLIC_KEYS`, mapping JSON `signature_kid` vers clé publique base64url. Le corps est limité à 20 Ko. Si les clés publiques ou la configuration Supabase manquent, le endpoint renvoie 503 et n'accepte rien.

Une validation réussie renvoie uniquement un ACK technique `verification-only`. Aucune capacité n'est exécutée, aucun fichier Blomp n'est lu ou écrit, aucun agent n'est déclenché et aucune tâche n'est créée. L'endpoint ne constitue pas encore une passerelle opérationnelle.

## Tests

- Tests Node du protocole : 11 cas couvrant signature, canonicalisation, falsification, expiration, horloge, capacités, route, champs sensibles et payload.
- Tests Node anti-rejeu : claim, doublon, indisponibilité, TTL invalide et signature vérifiée avant le stockage.
- Tests HTTP ajoutés : health scaffold, configuration absente fail-closed, JSON malformé et corps supérieur à 20 Ko.
- Test PostgreSQL concurrentiel opt-in : lance deux RPC identiques en parallèle et exige exactement un succès ; il est ignoré sans `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` d'un projet de test jetable.
- Migration candidate additionnelle : RPC de purge bornée (1 à 5 000 lignes par appel), réservé à `service_role`, non planifié. Le test pgTAP vérifie existence, permissions et suppression d'une ligne expirée.
- Commande : `npm test` ; pour le test concurrentiel, fournir uniquement les identifiants d'un projet Supabase jetable dans l'environnement local/CI.

Les tests HTTP viennent d'être ajoutés et attendent une exécution CI sur le HEAD actuel. Ne pas annoncer leur réussite avant le résultat du workflow.

## Gates obligatoires avant activation

1. CI complète sur le HEAD actuel et test d'intégration HTTP avec Supabase de test.
2. Test de concurrence PostgreSQL : deux claims simultanés du même nonce, exactement un seul succès.
3. Planifier, après approbation OWNER, l'appel périodique au RPC de purge bornée ; le RPC et ses tests sont préparés, mais aucun scheduler n'est activé.
4. Réconciliation de l'historique des migrations et revue de la dépendance PR #14.
5. Configuration OWNER approuvée : URL Supabase, service-role uniquement côté serveur et clé publique partenaire vérifiée hors bande.
6. Revue de sécurité de l'exposition HTTP, puis approbation OWNER explicite avant migration distante ou activation.

Aucune clé privée, clé Supabase ou identifiant fournisseur n'est inclus dans le dépôt. Aucune migration distante, activation fournisseur, lecture/écriture Blomp ou modification de données CASH ZONE n'est autorisée par cette proposition.
