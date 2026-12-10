# CENTRAL BLUMP — reconciliation Supabase distant/local

Date : 2026-12-10. Contrôle en lecture seule du schéma distant `mudinaanjnmzsnqeqfvo` et du dépôt `lekmask/CENTRAL-BLUMP`.

## Résultat

La structure métier principale est présente à distance. Après l'application de la migration forward-only, Supabase enregistre 12 versions et le dépôt contient 8 fichiers SQL. Trois versions correspondent exactement par numéro (`20261210051635`, `20261210060506`, `20261210070749`) ; neuf versions distantes et cinq fichiers locaux restent sans correspondance exacte de numéro. Plusieurs migrations historiques sont regroupées dans les fichiers locaux ; leur équivalence fonctionnelle est documentée séparément et ne constitue pas un checksum SQL complet.

## Correspondances vérifiées

| Historique distant | Fichier local | Résultat |
|---|---|---|
| `20261205014547 central_blump_core_schema_v1` + `20261205014559 central_blump_indexes_and_agent_assistants_v1` | `20261205010000_central_blump_core.sql` | Les tables privées attendues, les tables d'agents/assistants, les tâches, les fichiers et les index sont présentes. Le fichier local regroupe les éléments en un seul fichier. |
| `20261205014702 central_blump_owner_memberships_v1` | `20261205020000_owner_memberships.sql` | Table présente. Le défaut distant était `active` au relevé initial ; la migration forward-only `20261210070749` l'a maintenant remplacé par `invited`. |
| `20261205161535 blump_assistant_chat` | `20261205170000_blump_assistant_chat.sql` | Tables, RLS, politiques et RPC d'assistant présentes. |
| `20261205162356 blump_assistant_subagents` | `20261205180000_blump_assistant_subagents.sql` | Les RPC distantes acceptent bien les slugs des assistants et vérifient OWNER/AAL2. |
| `20261205170448 central_blomp_vault_storage` | `20261205200000_central_blomp_vault_storage.sql` | Colonnes de stockage, routes, Vault, fonctions et ACL serveur présents. Les fonctions `store_storage_secret` et `read_storage_secret` sont exécutables par `service_role` et `postgres`, pas par les rôles publics. |
| `20261210051635 require_owner_aal2` | `20261210051635_require_owner_aal2.sql` | Version et protection AAL2 concordantes. |
| `20261210060506 require_aal2_blump_assistant_rpcs` | `20261210060506_require_aal2_blump_assistant_rpcs.sql` | Version locale et distante identiques ; les définitions des RPC AAL2 ont été contrôlées. |

## Écarts distants sans source historique locale

- `20261205014824 central_blump_owner_identity_reservation` : la clé `primary_owner_identity` existe dans `blump_private.owner_settings`, mais sa valeur n'a pas été lue et le SQL original de la migration n'est pas disponible dans le dépôt. La correspondance exacte n'est donc pas certifiée.
- `20261205150230 secure_owner_invites_server_only` et `20261205150326 add_atomic_owner_invite_claim` : la table `blump_private.owner_invites`, son index partiel d'e-mail en attente et la fonction `blump_private.claim_owner_invite(uuid)` sont présents à distance, mais aucun fichier historique correspondant n'existait dans le dépôt.

## Migration forward-only appliquée

Le fichier `20261210070749_reconcile_owner_invites_and_membership_defaults.sql` contient la migration *forward-only* et idempotente appliquée :
- conserve les lignes existantes ;
- met le défaut des nouveaux statuts OWNER à `invited` (plus sûr que `active`) sans modifier les memberships existants ;
- crée la table d'invitation si elle manque ;
- active RLS, retire les droits publics et réserve les opérations à `service_role` ;
- recrée l'index d'unicité des invitations en attente ;
- recrée la fonction atomique de réclamation et limite son exécution à `service_role`.

Cette migration a été appliquée au projet Supabase `mudinaanjnmzsnqeqfvo` le 10/12/2026 et enregistrée à distance sous la version `20261210070749`. Le replay local et les 25 assertions pgTAP ont réussi avant application. Le contrôle post-application confirme le défaut `invited`, les ACL service_role-only et la conservation des données : 0 membership existant et 1 invitation en attente. Elle ne réécrit pas les migrations historiques : elle capture l'état fonctionnel distant dans une migration forward-only et explicite le défaut de statut.

## Contrôles de sécurité distants

- Toutes les tables observées dans `blump_private` et les deux tables publiques de conversation ont RLS activée.
- Les conversations et messages ont des politiques SELECT limitées à l'utilisateur courant et à `public.is_blump_owner()`.
- `public.is_blump_owner()` exige une identité authentifiée, un JWT `aal2` et un membership OWNER actif.
- Les trois RPC de conversation contrôlées exigent également AAL2 dans leur corps.
- Les secrets de stockage sont référencés par UUID Vault ; aucune valeur de secret n'a été lue.
- Aucun membership, invitation, contenu de conversation ou objet de stockage n'a été modifié.

## Reste à confirmer avant réconciliation complète

1. Obtenir ou reconstituer depuis une source de confiance le SQL original de `20261205014824` pour documenter précisément la réservation d'identité OWNER.
2. Récupérer les sources SQL originales des versions distantes historiques regroupées dans les fichiers locaux, puis comparer leurs corps SQL exacts.
3. Ne pas exécuter de `migration repair`, `db push` global ou rejeu d'historique à l'aveugle. La migration forward-only `20261210070749` est déjà appliquée et vérifiée ; les autres divergences restent à documenter individuellement.
