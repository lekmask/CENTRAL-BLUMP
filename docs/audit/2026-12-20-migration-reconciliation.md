# CENTRAL-BLUMP — réconciliation des migrations (20 décembre 2026)

Périmètre : dépôt `lekmask/CENTRAL-BLUMP`, branche `main`, projet Supabase `mudinaanjnmzsnqeqfvo`. Lecture seule côté base. Aucune migration distante exécutée.

## Comptage actuel

- Fichiers SQL présents sur `main` : 9.
- Versions dans l'historique Supabase distant : 13.
- Les 13 versions distantes ont été rapprochées des fichiers actuels et de la réconciliation déjà fusionnée dans la PR #30.
- Un seul objet historique n'a toujours pas son SQL d'origine disponible : `20261205014824_central_blump_owner_identity_reservation`. La présence de la clé `primary_owner_identity` dans `blump_private.owner_settings` a été documentée, mais la valeur n'a pas été lue et l'équivalence exacte du SQL historique n'est pas certifiée.

## Correspondances documentées

| Historique distant | Source locale / traitement |
|---|---|
| `20261205014547` + `20261205014559` | Consolidées dans `20261205010000_central_blump_core.sql` |
| `20261205014702` | `20261205020000_owner_memberships.sql` ; le défaut distant historique différait, puis PR #30 a rétabli le défaut fail-closed pour les nouveaux memberships |
| `20261205014824` | SQL historique introuvable ; objet/clé présent, équivalence non certifiée |
| `20261205150230` + `20261205150326` | Objets d'invitation documentés et capturés par la migration forward-only `20261210070749_reconcile_owner_invites_and_membership_defaults.sql` |
| `20261205161535` | `20261205170000_blump_assistant_chat.sql` |
| `20261205162356` | `20261205180000_blump_assistant_subagents.sql` |
| `20261205170448` | `20261205200000_central_blomp_vault_storage.sql` |
| `20261210051635` | `20261210051635_require_owner_aal2.sql` |
| `20261210060506` | `20261210060506_require_aal2_blump_assistant_rpcs.sql` |
| `20261210070749` | `20261210070749_reconcile_owner_invites_and_membership_defaults.sql` |
| `20261211121831` | `20261211121831_add_central_blump_foreign_key_indexes.sql` |

La PR #30 a été fusionnée et a ajouté la documentation de réconciliation ainsi que la migration forward-only des invitations. Elle n'a pas appliqué cette migration à la base distante. Son commentaire précise que la migration doit encore passer le replay local et les tests.

## Contrôles de sécurité

L'advisor Supabase signale 5 fonctions SECURITY DEFINER exécutables par `authenticated` et 15 tables RLS sans politique dans `blump_private`. Ces tables sont dans un schéma privé. Le contrôle des privilèges confirme que `anon` et `authenticated` n'ont pas le droit USAGE sur `blump_private`, tandis que `service_role` l'a. Le paramètre `pgrst.db_schemas` n'a pas retourné de valeur explicite lors de la lecture. L'absence de politique est donc cohérente avec un schéma backend-only ; ne pas ajouter de politiques larges. Vérifier les grants complets et les fonctions SECURITY DEFINER avant toute modification.

Les cinq fonctions signalées sont :
- `append_blump_assistant_messages`
- `get_blump_agent_prompt`
- `get_or_create_blump_assistant_conversation`
- `is_blump_owner`
- `request_blump_owner_access`

Les trois RPC d'assistant et le helper OWNER utilisent le garde OWNER/AAL2 dans leurs définitions contrôlées ; `request_blump_owner_access` est une fonction d'accès authentifié à revoir selon son contrat et ses limites. Les search_path des cinq fonctions sont vides.

La migration `20261210070749` établit le défaut `invited` pour les nouveaux memberships sans modifier les lignes existantes, recrée la table d'invitation si nécessaire, active RLS, limite les droits à `service_role`, et réserve la réclamation atomique à `service_role`. Les colonnes live observées ont bien le défaut `invited` et `pending`.


## Memory Cloud / Blomp — état réel

Lecture des seules métadonnées : `blump_private.storage_accounts` = 0, `blump_private.storage_routes` = 0 et `blump_private.file_objects` = 0. Aucun compte Blomp, routage ou fichier objet n'est actuellement enregistré dans CENTRAL-BLUMP. La connexion externe et la synchronisation mémoire ne sont pas démontrées. Aucun secret Vault n'a été lu et aucune écriture n'a été effectuée.


## Agents et tâches — état réel

Le registre live `blump_private.agents` contient 9 agents avec le statut `planned`; `blump_private.tasks` ne contient aucune tâche. Les agents CENTRAL-BLUMP sont donc définis dans le registre mais aucun runtime de tâche actif n'est démontré par ces tables.

## Critères de clôture

1. Retrouver ou reconstruire depuis une source de confiance le SQL de la migration `20261205014824`.
2. Rejouer les neuf fichiers locaux sur une base jetable et vérifier l'équivalence fonctionnelle du schéma.
3. Vérifier les grants complets et la configuration des schémas PostgREST exposés.
4. Exécuter les tests des invitations, OWNER/AAL2, assistants et Vault.
5. Comparer les objets du schéma après replay, sans lire les valeurs de secrets Vault.
6. Validation OWNER distincte avant toute migration distante.

