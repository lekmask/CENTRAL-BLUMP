# CENTRAL BLUMP — registre de réconciliation technique
Date de contrôle : 8 décembre 2026
Branche de travail : audit/reconciliation-2026-12-08
Dépôt canonique : lekmask/CENTRAL-BLUMP
Projet Supabase : central-blump (mudinaanjnmzsnqeqfvo), eu-west-3

> Nature du document : audit en lecture seule et plan de correction. Aucun changement de base, permission, intégration ou déploiement n'a été effectué.

## 1. État observé

| Domaine | État observé | Conséquence |
|---|---|---|
| Migrations Supabase | 9 versions distantes | Le backend existe réellement |
| Edge Functions | 3 fonctions actives | Fonctions déployées, parcours E2E non démontré |
| Agents | 9 enregistrements, tous planned | Aucun agent déclaré actif |
| Permissions agents | 0 permission sur les 9 agents | Aucun privilège agent attribué |
| Assistants | 7 enregistrements | État planned à contrôler |
| Tâches | 0 | Pas de file de travail active |
| Approbations OWNER | 0 | Workflow d'approbation non initialisé |
| Adhésions OWNER | 0 | Aucun membre OWNER actif observé |
| Comptes de stockage | 0 | Blomp non connecté/configuré |

Le README de main est obsolète lorsqu'il affirme qu'aucun projet Supabase n'existe : un projet dédié, neuf migrations et trois Edge Functions sont présents.

## 2. Sécurité

Supabase Advisors signale :
- 15 tables du schéma privé blump_private avec RLS activée et sans politique ;
- 5 fonctions SECURITY DEFINER exécutables par authenticated.

L'absence de politiques sur des tables privées peut être une protection volontaire si aucun accès direct client n'est attendu. Ne pas ajouter de politiques RLS génériques. Vérifier les grants effectifs, l'exposition du schéma, les appels serveur, l'authentification OWNER et les définitions de chaque fonction avant de décider.

Fonctions signalées :
- append_blump_assistant_messages
- get_blump_agent_prompt
- get_or_create_blump_assistant_conversation
- is_blump_owner
- request_blump_owner_access

Préparer une revue de chaque définition SQL, grants, search_path, contrôle auth.uid et séparation des responsabilités. Aucune révocation ni modification n'a été appliquée.

## 3. Agents et orchestration

Les neuf agents :
- central-director
- blump-ia-liaison
- central-blomp-progress-worker
- global-progress-coordinator
- backup-manager
- file-manager
- memory-manager
- security-auditor
- storage-manager

Tous sont planned avec permissions []. Sept assistants sont associés. Aucun agent ne doit être activé par simple présence dans la base.

Le moteur runtime de la PR #8 doit être rapproché du schéma réellement déployé. Les différences de schéma et de modèle de données doivent être traitées avant de créer des tâches ou des permissions.

Le modèle cible doit comporter :
- tâches persistantes avec états explicites ;
- approbations OWNER distinctes des demandes ;
- leases atomiques et expirables ;
- heartbeat, retries bornés, idempotency keys ;
- événements d'audit append-only ;
- limites de concurrence et kill-switch ;
- permissions minimales par agent et par action ;
- exécution serveur seulement, jamais dans le navigateur.

## 4. BLOMP et passerelle

La table storage_accounts ne contient aucun compte. Aucun compte Blomp ne doit être considéré connecté.

La PR #14 propose un protocole signé Ed25519 avec nonce, expiration, clé d'idempotence et liste blanche de messages. Il manque la persistance anti-rejeu, l'endpoint de passerelle déployé, l'accusé de réception signé, le dispatch réel et les tests d'intégration avec un compte Blomp.

La passerelle doit rester désactivée jusqu'à ce que :
1. la validation de signature et de timestamp soit testée ;
2. les nonces soient persistés atomiquement et rejetés en cas de rejeu ;
3. les messages soient idempotents ;
4. les clés soient stockées côté serveur ;
5. les contrats d'API et limites de données soient validés par les deux projets ;
6. les tests croisés soient réussis dans un environnement isolé.

Aucun partage direct de base, service_role, session ou identité CASH ZONE n'est autorisé.

## 5. Pull requests ouvertes

- PR #8 — moteur runtime protégé : https://github.com/lekmask/CENTRAL-BLUMP/pull/8
- PR #14 — protocole passerelle signé : https://github.com/lekmask/CENTRAL-BLUMP/pull/14
- PR #16 — orchestration persistante OWNER : https://github.com/lekmask/CENTRAL-BLUMP/pull/16

Les trois PR sont en brouillon. Elles doivent être évaluées ensemble pour éviter des contrats incompatibles entre moteur, tâches et passerelle. Aucune fusion n'est autorisée par ce dossier.

## 6. Architecture cible

OWNER → Contremaître IA → agents spécialisés.
CENTRAL BLUMP conserve sa base et ses identités.
CASH ZONE conserve sa base et ses identités.
BLOMP fournit le stockage multi-comptes, sans devenir une base métier.
Les échanges passent par des API serveur signées, autorisées, idempotentes et journalisées.
Mode lecture seule par défaut ; toute action sensible exige approbation OWNER explicite.

## 7. Ordre de correction

P0 — rapprocher les neuf migrations distantes et les sources du dépôt.
P0 — vérifier les cinq fonctions SECURITY DEFINER et les grants.
P0 — finaliser le modèle de tâches et d'approbations OWNER.
P1 — mettre en cohérence les neuf agents et les sept assistants.
P1 — tester le runtime dans un environnement isolé.
P1 — finaliser la passerelle signée et l'anti-rejeu persistant.
P2 — configurer un compte Blomp uniquement après validation OWNER et stockage sûr des identifiants.
P2 — tests restauration, transfert, SHA-256, reprise, quotas et audit.
P2 — revue OWNER puis décision de publication.

## 8. Actions interdites sans approbation OWNER explicite

- création d'adhésion OWNER, approbation, tâche ou permission ;
- connexion d'un compte Blomp ou enregistrement de secrets ;
- modification des tables privées, RLS ou fonctions SQL ;
- activation des agents, assistants ou passerelles ;
- fusion de PR, publication ou déploiement ;
- partage de base, identités, rôles ou secrets avec CASH ZONE.

## 9. Preuves à conserver

Conserver date UTC, branche/commit, versions de migrations, définition et grants des fonctions, résultats de tests, compte Blomp vérifié (sans secret), liens de PR et approbations OWNER. Ne jamais stocker de clé privée, jeton ou identifiant secret dans le dépôt.


## 10. Comparaison exacte des migrations locales/distantes

- 5 fichiers SQL locaux dans `supabase/migrations`.
- 9 versions dans l'historique Supabase.
- Aucun timestamp/version local ne correspond exactement à un préfixe distant. En revanche, la comparaison SQL par MD5 confirme trois contenus strictement identiques aux migrations distantes correspondantes : assistant_chat, assistant_subagents et vault_storage. Les deux autres fichiers locaux (core et owner_memberships) ont un contenu différent.

### Versions locales
```
20261205010000_central_blump_core.sql
20261205020000_owner_memberships.sql
20261205170000_blump_assistant_chat.sql
20261205180000_blump_assistant_subagents.sql
20261205200000_central_blomp_vault_storage.sql
```

### Versions distantes
```
20261205014547 central_blump_core_schema_v1
20261205014559 central_blump_indexes_and_agent_assistants_v1
20261205014702 central_blump_owner_memberships_v1
20261205014824 central_blump_owner_identity_reservation
20261205150230 secure_owner_invites_server_only
20261205150326 add_atomic_owner_invite_claim
20261205161535 blump_assistant_chat
20261205162356 blump_assistant_subagents
20261205170448 central_blomp_vault_storage
```

Le fichier core local regroupe des éléments du schéma de base et des index/assistants distants, mais son contenu n'est pas identique aux deux migrations distantes prises séparément. Le fichier owner_memberships local diffère de la migration distante correspondante. Trois migrations distantes OWNER (réservation d'identité, sécurisation des invitations et claim atomique) n'ont pas de fichier local distinct correspondant.

**Blocage :** obtenir une source restaurable du schéma et des migrations appliquées, comparer le SQL exact, produire un mapping version/nom/hash et reconstruire l'historique local sans altérer la base. Ne pas lancer db push, reset ou apply_migration pour tenter de faire coïncider les nombres.


## 11. Vérification des privilèges effectifs

Sur les 15 tables de blump_private signalées RLS enabled / no policy, les privilèges SQL observés sont : 0 grant anon, 0 grant authenticated et 12 grants service_role cumulés. Aucun accès direct aux tables privées n'est accordé aux rôles clients observés. L'absence de politiques est donc cohérente avec une stratégie d'accès serveur uniquement ; ne pas créer de politiques RLS génériques.

Les cinq fonctions SECURITY DEFINER signalées comme exécutables par authenticated ne sont pas exécutables par anon. Revue de leur logique :
- append_blump_assistant_messages : auth.uid() non nul et is_blump_owner() obligatoire ; messages liés à la conversation OWNER ;
- get_blump_agent_prompt : is_blump_owner() obligatoire ;
- get_or_create_blump_assistant_conversation : auth.uid() et is_blump_owner() obligatoires ;
- is_blump_owner : vérifie auth.uid() et une adhésion OWNER active dans blump_private.owner_memberships ;
- request_blump_owner_access : authentification obligatoire et crée une demande/adhésion au statut invited, pas une adhésion OWNER active.

Les cinq fonctions ont un search_path vide ou contrôlé. Les alertes Advisors ne démontrent donc pas à elles seules une exposition publique. Le point de contrôle restant est la validation complète des transitions d'adhésion, de l'invitation initiale OWNER et des tests négatifs avec un compte authentifié non-OWNER.


## 12. Réconciliation du modèle de tâches entre PR #8, PR #16 et la base réelle

La base réelle possède déjà :
- `blump_private.tasks` avec `task_type`, `payload`, `status`, `priority`, `requested_by`, `result`, `error`, `created_at`, `started_at`, `completed_at` ;
- `blump_private.owner_approvals` avec `action`, `target`, `requested_by`, `status`, `approved_by`, `created_at`, `decided_at`, `expires_at` ;
- `blump_private.audit_events` append-style ;
- zéro tâche et zéro approbation dans les lignes observées.

Écarts de conception :
1. PR #8 utilise un contrat runtime normalisé autour de `action`, `idempotency_key` et `owner_approved_at`, alors que la table existante expose `task_type` et ne contient pas ces champs.
2. PR #16 propose de nouvelles tables `blump_tasks`, `blump_task_events`, `blump_task_attempts`, `blump_task_dependencies` et `blump_task_locks`. Cela créerait un deuxième modèle de tâches à côté de `blump_private.tasks` et du journal `blump_private.audit_events`.
3. États actuels observés/documentés : `queued`, `running`, `waiting_approval`, `succeeded`, `failed`, `cancelled`. PR #16 ajoute `waiting_owner`, `blocked`, `paused`. Le vocabulaire doit être unifié avant l'implémentation.
4. `owner_approvals` n'a pas de clé étrangère vers `tasks`. L'approbation n'est donc pas encore attachée à un task/action/payload digest précis.
5. Le runtime PR #8 ne fournit volontairement pas d'adaptateur durable ; aucun worker ne doit être lancé tant que les opérations atomiques et la validation d'approbation ne sont pas reliées à la base.

Décision technique recommandée :
- conserver `blump_private.tasks` comme table canonique ;
- conserver `blump_private.owner_approvals` comme registre d'approbation, en y ajoutant une liaison non ambiguë vers tâche/action et empreinte de payload dans une migration additive ;
- réutiliser `blump_private.audit_events` pour l'historique append-only, sauf preuve de capacité insuffisante ;
- ajouter uniquement les champs et tables manquants nécessaires aux tentatives, leases, idempotency keys, resource locks et disponibilité ;
- définir une seule machine à états, avec `waiting_owner` (ou `waiting_approval`, choix à figer) comme état unique ;
- adapter PR #8 et PR #16 au même contrat et supprimer les schémas parallèles avant merge.

Aucune migration ni table n'a été créée. Cette section est une décision de conception proposée pour éviter la duplication du runtime.


## 13. Advisors performance/health (8 décembre)

CENTRAL BLUMP :
- 3 clés étrangères sans index couvrant : `owner_invites.claimed_user_id`, `storage_routes.storage_account_id`, `public.blump_assistant_messages.user_id` ;
- 10 index signalés inutilisés, notamment sur file_objects, ai_memories, audit_events, backup_jobs, tasks et transfer_jobs ;
- aucun finding Health Advisor à cette date.

Les index inutilisés ne doivent pas être supprimés avant une période d'observation représentative ; l'absence d'usage peut simplement refléter le fait que les tables sont encore vides. Les index de clés étrangères manquants doivent être évalués en fonction des volumes et des chemins de jointure, puis proposés dans une migration additive testée.


## 14. Actualisation vérifiée — 9 décembre 2026

Contrôle en lecture seule effectué le 9 décembre 2026 sur Supabase CENTRAL BLUMP et le dépôt GitHub.

### 14.1 Empreintes SQL

Les fichiers locaux suivants ont été relus sur la branche `audit/reconciliation-2026-12-08`. Les empreintes MD5 locales ont été comparées aux empreintes MD5 calculées dans Supabase sur `array_to_string(statements, E'\\n')`.

| Fichier local | MD5 local | Version distante | MD5 distant | Résultat |
|---|---|---|---|---|
| `20261205170000_blump_assistant_chat.sql` | `0ea5e33327349795ec171cc1bd9cc0fc` | `20261205161535` | `0ea5e33327349795ec171cc1bd9cc0fc` | Exact |
| `20261205180000_blump_assistant_subagents.sql` | `42a58e8abcae33ee9e43f57164b278c9` | `20261205162356` | `42a58e8abcae33ee9e43f57164b278c9` | Exact |
| `20261205200000_central_blomp_vault_storage.sql` | `4eae77847667af26cfec5a4f9d9d4191` | `20261205170448` | `4eae77847667af26cfec5a4f9d9d4191` | Exact |
| `20261205010000_central_blump_core.sql` | `47836ba773e24c74a63834c515918fd1` | `20261205014547` | `b5d92da16994040d9bdc779f717d1f8f` | Différent |
| `20261205020000_owner_memberships.sql` | `ab41500492575917d11623f948efc033` | `20261205014702` | `54b8e59587597d745e1a6def6cbb3a31` | Différent |

Le fichier core local contient aussi plusieurs index et la création des assistants, ce qui montre un regroupement de contenu provenant de migrations distantes distinctes. Une comparaison sémantique complète reste nécessaire pour reconstruire une séquence locale fidèle. Ne pas déduire une équivalence du seul regroupement.

### 14.2 Historique distant confirmé

Les neuf migrations présentes dans Supabase sont :

```
20261205014547 central_blump_core_schema_v1
20261205014559 central_blump_indexes_and_agent_assistants_v1
20261205014702 central_blump_owner_memberships_v1
20261205014824 central_blump_owner_identity_reservation
20261205150230 secure_owner_invites_server_only
20261205150326 add_atomic_owner_invite_claim
20261205161535 blump_assistant_chat
20261205162356 blump_assistant_subagents
20261205170448 central_blomp_vault_storage
```

Trois fichiers locaux sont des copies SQL exactes. Deux divergent. Les migrations de réservation OWNER, de sécurisation des invitations et de claim atomique ne disposent pas de fichier local distinct. Le regroupement des deux premières migrations distantes dans le fichier core local doit être documenté sans réécrire l'historique de production.

### 14.3 État Supabase observé

| Élément | Valeur |
|---|---:|
| Migrations | 9 |
| Edge Functions actives | 3 |
| Agents | 9, tous planned |
| Assistants | 7, aucun actif |
| Permissions agents non vides | 0 |
| Tâches | 0 |
| Approbations OWNER | 0 |
| Adhésions OWNER | 0 |
| Invitations OWNER en attente | 1 |
| Comptes de stockage | 0 |

Edge Functions actives observées :
- `claim-owner-invite` — version 3, JWT requis ;
- `blomp-storage-manager` — version 1, JWT requis ;
- `central-assistant` — version 3, JWT requis.

Présence d'une fonction active ne signifie pas que son parcours fonctionnel a réussi en test de bout en bout.

### 14.4 Pull requests — état observé

Les PR #8, #14, #16 et #18 sont toujours ouvertes, en brouillon et non fusionnées au moment du contrôle. Elles ciblent `main`. Aucune n'a été fusionnée ni publiée par cette actualisation.

### 14.5 Supabase Advisors — constats actuels

- 5 avertissements de fonctions `SECURITY DEFINER` exécutables par `authenticated` ;
- 15 tables privées avec RLS activée et sans policy ;
- 3 clés étrangères sans index couvrant ;
- 10 index signalés comme inutilisés ;
- aucun finding Health signalé dans le dernier retour Advisors.

Ne pas créer de policies RLS génériques, ne pas révoquer de privilèges et ne pas supprimer les index sur la seule base de ces alertes. Vérifier l'intention, les grants, les chemins d'appel et les usages avant toute migration additive.

### 14.6 Décisions et actions restantes

1. Reconstituer les neuf migrations locales en conservant les versions distantes comme historique de référence.
2. Produire un mapping précis entre les deux fichiers locaux composites/divergents et les migrations distantes concernées.
3. Ajouter les trois migrations OWNER manquantes sous forme de fichiers historiques restaurés, sans les réappliquer en production.
4. Tester une reconstruction sur un environnement isolé avant toute proposition de migration.
5. Finaliser l'unique contrat de tâches entre PR #8 et PR #16, en conservant `blump_private.tasks` comme table canonique sauf preuve contraire.
6. Valider le parcours d'invitation OWNER et les tests négatifs non-OWNER avant toute activation.
7. Réexaminer la passerelle PR #14, son anti-rejeu persistant et ses tests inter-projets.
8. Soumettre les preuves et les diffs à OWNER avant toute fusion ou modification de production.

Aucun changement Supabase, permission, donnée, identité, agent, secret ou déploiement n'a été effectué pendant ce contrôle. Cette actualisation modifie uniquement le dossier documentaire de la branche d'audit.


## 15. Actualisation de suivi — 9 décembre 2026 (contrôle complémentaire)

Contrôle complémentaire en lecture seule effectué le 9 décembre 2026. La PR #18 a été relue : elle reste ouverte, en brouillon, non fusionnée, cible `main`, branche `audit/reconciliation-2026-12-08`, head `119fc5f3b42cd40fba503aad5a90fb4c5d712597`.

### 15.1 État des lignes métier confirmé

Les comptages directs des tables privées confirment :
- `blump_private.agents` : 9 lignes, toutes `planned` ;
- `blump_private.agent_assistants` : 7 lignes, aucune active ;
- permissions agents non vides : 0 ;
- `blump_private.tasks` : 0 ligne ;
- approbations OWNER : 0 ;
- adhésions OWNER actives : 0 ;
- invitations OWNER en attente : 1 ;
- comptes de stockage : 0.

Les trois Edge Functions déployées restent `claim-owner-invite` v3, `blomp-storage-manager` v1 et `central-assistant` v3, avec JWT requis. Leur présence ne prouve pas une exécution fonctionnelle complète.

### 15.2 Dépendances des PR

Les PR #5, #7, #8, #9, #10, #11, #12, #14, #16, #17 et #18 ont été retrouvées ouvertes et en brouillon lors de l'inventaire. Les PR #8, #9, #10, #12, #14, #16 et #18 touchent à des dépendances de sécurité, runtime, tâches, AAL2 ou passerelle. Elles doivent être examinées comme un ensemble cohérent, mais chaque PR conserve sa revue indépendante.

### 15.3 Points non clôturés

- CB-01 reste en cours : le registre de réconciliation est actualisé, mais la reconstruction fidèle des neuf migrations et les tests isolés ne sont pas terminés.
- Le contrat canonique des tâches doit rester basé sur `blump_private.tasks` jusqu'à décision technique approuvée ; ne pas créer un deuxième système de tâches concurrent.
- La passerelle PR #14 reste non validée tant que l'anti-rejeu persistant, les accusés de réception et les tests inter-projets ne sont pas démontrés.
- Les contrôles de l'invitation initiale OWNER et les refus non-OWNER restent à tester.
- Le README de `main` doit être corrigé dans une proposition documentaire distincte ; aucune modification de `main` n'a été effectuée.

Aucun changement de production, donnée, identité, permission, secret, agent, fonction déployée ou configuration n'a été effectué pendant cette actualisation. Seul ce registre documentaire sur la branche d'audit est mis à jour.


## 15. Contrôle de cohérence complémentaire — 9 décembre 2026 (relecture)

Relecture directe du dépôt, de la pull request documentaire et de l'historique Supabase le 9 décembre 2026.

- Projet : lekmask/CENTRAL-BLUMP
- Migrations distantes : 9 (liste relue directement dans Supabase)
- PR documentaire : #18, état `open`, `draft=true`, `merged=false`, cible `main`.
- Branche d'audit : `audit/reconciliation-2026-12-08`
- SHA de tête de PR relu : `1892c7bbd5f24ff40242c84010177579b7a22619`
- Le SHA de tête de PR relu correspond au SHA précédemment inscrit dans le registre.

Cette relecture confirme que le dossier reste une proposition documentaire en attente de revue OWNER. Aucun merge, déploiement, changement SQL, changement de permission, modification de solde, activation d'agent, démarrage de worker ou changement de secret n'a été exécuté. Les constats de sécurité et les écarts techniques déjà listés restent ouverts jusqu'à preuve de correction et tests dédiés.


## 16. Recontrôle horodaté — 9 décembre 2026, 01:21 CET

Relecture en direct de GitHub et Supabase : PR #18 `open`, `draft=true`, `merged=false`, base `main`, branche `audit/reconciliation-2026-12-08`, head `da0a46db56534c56450e458f24ff1021f5f005f3`. Historique Supabase : 9 migrations, liste des versions relue. Requête SQL de comptage : 9 agents, 7 assistants, 0 tâche dans les tables canoniques interrogées.

La PR documentaire n'est pas fusionnée. L'état de présence des fonctions Edge ne vaut pas preuve de tests E2E. CB-01 reste ouvert : les 9 versions distantes sont identifiées, mais la reconstruction locale fidèle, le mapping complet version/nom/hash et les tests isolés ne sont pas clôturés.

Aucune migration, écriture SQL, modification de permissions, tâche, identité, secret, fonction déployée ou déploiement n'a été exécuté pendant ce contrôle. Mise à jour documentaire seulement.


## 17. Commande globale — audit transversal du 9 décembre 2026, 01:25 CET

Contrôles indépendants exécutés en parallèle, en lecture seule : statut projet Supabase, migrations, Edge Functions, Database Linter, tables privées/publiques, comptages SQL ciblés, inventaire GitHub des PR ouvertes et relecture de ce registre.

### État d'infrastructure
- Projet Supabase `central-blump` : `ACTIVE_HEALTHY`, région `eu-west-3`, PostgreSQL 17.12.0.002.
- 9 migrations distantes, versions listées et identifiées.
- 3 Edge Functions actives : `central-assistant` v3, `claim-owner-invite` v3, `blomp-storage-manager` v1 ; `verify_jwt=true` pour les trois. Déploiement présent ≠ preuve de tests E2E ou d'utilisation.
- Comptages SQL : 9 agents, 7 liens assistant, 0 tâche dans `blump_private.tasks`, 0 approbation OWNER, 0 adhésion OWNER active, 0 compte de stockage.

### Database Linter — contrôles complets
- 5 fonctions SECURITY DEFINER exécutables par authenticated (warning) : `append_blump_assistant_messages`, `get_blump_agent_prompt`, `get_or_create_blump_assistant_conversation`, `is_blump_owner`, `request_blump_owner_access`.
- 15 tables RLS sans policy dans le schéma privé (information) ; ne pas créer de policies génériques. Vérifier les chemins d'accès service-role/backend et l'absence d'exposition API.
- 3 clés étrangères sans index couvrant ; 10 index signalés inutilisés. Ces constats sont des pistes d'analyse, pas des autorisations de modification/suppression.
- Vérifications security, performance et health : statut `complete`.

### GitHub
- Inventaire de recherche : 11 PR ouvertes, toutes brouillons au moment du contrôle : #18, #17, #16, #14, #12, #11, #10, #9, #8, #7, #5.
- PR #18 : ouverte, brouillon, non fusionnée, mergeable=true, branche `audit/reconciliation-2026-12-08`, head `f46b2ee21f440f58eaf5ca03ec6e626f2f29c63d`.

### Blocages et dépendances
CB-01 reste en cours. Les 9 migrations distantes sont identifiées, mais il manque encore le rapprochement complet avec les fichiers sources locaux, les hashes/contenus, la reconstruction isolée et les tests. Les contrats runtime/tâches (PR #8/#9/#10/#16), AAL2 (#12), stockage (#11), passerelle (#14) et publication manuelle (#17) forment des dépendances distinctes à examiner ; aucune ne doit être fusionnée automatiquement.

Aucune modification de schéma, données métier, permissions, identités, secrets, Edge Function, worker, PR state, merge ou déploiement n'a été exécutée. Cette section est documentaire seulement.


## 17. Exécution de la commande multi-actions — contrôle consolidé du 9 décembre 2026

### Infrastructure et migrations
- Supabase `central-blump` : `ACTIVE_HEALTHY`, région `eu-west-3`, PostgreSQL 17 ; 9 migrations distantes.
- 3 Edge Functions présentes et `ACTIVE` : `blomp-storage-manager`, `claim-owner-invite`, `central-assistant`. Cela prouve leur déploiement, pas l'exécution permanente d'un worker.
- Inventaire SQL relu : 15 tables `blump_private` et 2 tables `public`, toutes avec RLS activée.
- Comptages SQL relus : 9 agents, 7 assistants, 0 tâche, 0 approbation OWNER, 0 adhésion OWNER et 0 compte dans `blump_private.storage_accounts`.

### Sécurité
- Supabase Advisor : 15 constats INFO `rls_enabled_no_policy` sur les tables privées ; ne pas créer de politiques génériques, l'absence de politique peut être un cloisonnement intentionnel.
- Supabase Advisor : 5 fonctions `SECURITY DEFINER` du schéma public accessibles à `authenticated` ; vérification SQL séparée : `anon EXECUTE=false`, `authenticated EXECUTE=true` pour les cinq. Revue du corps SQL, `search_path`, authentification et contrôle OWNER requise ; aucune révocation appliquée.
- Health Advisor : aucun constat retourné.

### GitHub et CI
- PR #18 : ouverte, brouillon, non fusionnée, 1 fichier modifié ; tête relue avant cet ajout : `7dc9597ca63f716679056f51be25caee5e92e7e9`.
- Workflow CI sur cette tête : run #79, succès.
- Le README `main` est obsolète sur l'état d'infrastructure : il décrit encore une démonstration sans connexion Supabase alors que le projet Supabase est actif et contient les objets ci-dessus. Correction du README non entreprise.

### Hébergement
- Projet Vercel `central-blump` identifié.
- Déploiement production le plus récent consulté : état `ERROR`, code `git_info_fail`, commit source `1b350f3f677ffd6dcf03a2db65d29810579ff199`. Les événements de build consultables étaient vides ; cause profonde non établie.
- Un déploiement antérieur est `READY`. Aucun rollback, relance, promotion ou déploiement n'a été exécuté.

### État et prochaines actions
- CB-01 reste ouvert : le nombre de migrations est confirmé, mais la comparaison exacte des neuf versions avec les fichiers SQL, noms et checksums locaux n'est pas terminée.
- Orchestration bloquée : aucun agent actif dans le registre, aucune tâche, aucune approbation OWNER, aucune adhésion OWNER.
- BLOMP bloqué : aucun compte de stockage configuré.
- Passerelle inter-projets : contrat et tests isolés à terminer avant activation.
- Prochaine action : réconcilier les neuf migrations depuis les sources versionnées, puis auditer individuellement les cinq fonctions SECURITY DEFINER et définir le bootstrap OWNER sans créer d'adhésion ni de secret.

Aucune modification de base, migration, donnée métier, permission, identité, secret, fonction déployée, worker, domaine, PR fusionnée ou déploiement n'a été effectuée pendant cette passe. Document de suivi uniquement.


## 18. Actualisation du 9 décembre 2026 — recontrôle 01:35 CET

### Sources revérifiées
- Supabase project `central-blump` : `ACTIVE_HEALTHY`, PostgreSQL 17.12.0.002, eu-west-3.
- Supabase project `cash-zone` : `ACTIVE_HEALTHY`, PostgreSQL 17.12.0.002, eu-west-3.
- Migrations relues : CENTRAL 9 (liste version/nom relue) ; CASH 62 (liste version/nom relue). Le rapprochement des contenus SQL locaux/checksums n'est toujours pas achevé.
- PR #18 : open, draft, non merged, head `a5c02925da516a43667105bcb572f8075f5cbe13`; PR #385 : open, draft, non merged, head `5c079387bc10bae496e62e607106f87fbe8a2365`.

### CI réellement observée sur les têtes documentaires
- CENTRAL run #80 : terminé, succès ; étapes unit tests, Deno setup, type-check Edge Functions et build web toutes réussies.
- CASH : Secret scan #543 succès ; Quality checks #5024 succès ; workflow Pages #1614 : build, smoke UX/wallet, contrôles Offerwall, préparation et upload artefact réussis ; étape Publish to GitHub Pages explicitement `skipped`. Aucun site Pages publié par ce run.

### Supabase Advisors — nouveaux constats
- CENTRAL sécurité : 15 INFO `rls_enabled_no_policy`, 5 WARN `authenticated_security_definer_function_executable`.
- CENTRAL performance : 3 INFO `unindexed_foreign_keys`, 10 INFO `unused_index`.
- CASH sécurité : 27 INFO `rls_enabled_no_policy`, 35 WARN `authenticated_security_definer_function_executable`, 1 WARN `auth_leaked_password_protection`.
- CASH performance : 13 INFO `unindexed_foreign_keys`, 50 INFO `no_primary_key`, 20 INFO `unused_index`, 17 WARN `multiple_permissive_policies`.
- Health Advisors : aucun constat retourné sur les deux projets.

### État SQL et Edge Functions confirmé
- CENTRAL : 9 agents, 7 assistants, 0 tâche, 0 approbation OWNER, 0 adhésion OWNER, 0 compte de stockage ; 3 Edge Functions ACTIVE.
- CASH : 57 agents (4 ACTIVE/enabled, 50 CONFIGURED/enabled, 1 PLANNED/disabled, 2 PLANNED/enabled), 1 tâche REQUESTED ; 16 Edge Functions ACTIVE. La présence d'un worker Edge ACTIVE ne prouve pas une exécution continue ni un scheduler fonctionnel.

### Vercel — statut toujours bloqué
- Les deux déploiements production consultés restent ERROR, code `git_info_fail` : CENTRAL commit `1b350f3f677ffd6dcf03a2db65d29810579ff199`, CASH commit `57b621b470c776ba66cacc00302eefe2ea4d4242`. Les événements disponibles ne donnent pas la cause profonde. Aucun retry, rollback ou nouveau déploiement.

### Priorités corrigées
1. CASH sécurité P0 : analyser les 35 fonctions SECURITY DEFINER, les 17 cas de politiques permissives multiples et activer la protection contre mots de passe compromis après validation OWNER.
2. CENTRAL sécurité P0 : analyser les 5 fonctions SECURITY DEFINER ; confirmer que les 15 tables privées sont volontairement sans politique.
3. Migrations CB-01/CZ-01 : établir la correspondance fichier/version/SQL/checksum ; aucune migration à pousser.
4. Runtime CASH : expliquer les 2 PLANNED/enabled=true ; examiner la tâche REQUESTED, le kill-switch et le worker avant toute exécution.
5. Runtime CENTRAL : initialiser le workflow OWNER et le modèle de tâches après validation du schéma, sans créer d'adhésion ni de privilège implicitement.
6. Vercel : diagnostiquer git_info_fail avant toute action de déploiement.
7. BLOMP : aucun compte configuré dans CENTRAL ; liaison et restauration non prouvées.

Cette actualisation corrige le statut CI antérieur : les contrôles documentaires les plus récents ont maintenant terminé avec succès sur CENTRAL et CASH ; la publication GitHub Pages reste skipped. Aucune base, donnée métier, permission, identité, secret, configuration Auth, agent, worker, PR fusionnée ou déploiement n'a été modifié. Mise à jour documentaire seulement.


## 18. Actualisation globale — 9 décembre 2026, 01:36 CET

Recontrôle direct des sources connectées. Projet Supabase `central-blump` : `ACTIVE_HEALTHY`, PostgreSQL 17, région `eu-west-3`. Historique distant : 9 migrations (versions 20261205014547, 20261205014559, 20261205014702, 20261205014824, 20261205150230, 20261205150326, 20261205161535, 20261205162356, 20261205170448). 3 fonctions Edge répertoriées ACTIVE : `central-assistant`, `blomp-storage-manager`, `claim-owner-invite` ; cela ne prouve pas un worker permanent. Comptages SQL : 9 agents, 7 assistants, 0 tâche, 0 approbation OWNER, 0 compte de stockage.

Supabase Advisor relu : 15 INFO `rls_enabled_no_policy` et 5 WARN `authenticated_security_definer_function_executable`. Health Advisor : aucun finding. Les fonctions SECURITY DEFINER et les tables privées doivent être revues individuellement ; aucune politique ni grant modifié.

PR #18 : toujours OPEN, DRAFT, non fusionnée, 1 fichier modifié ; tête observée avant cette actualisation : `c557fdd84cc225ce68a650c7d089c3808f1dca2c`. Le SHA de tête peut évoluer après ce commit documentaire ; toujours relire la PR pour le SHA courant.

Vercel : projet `central-blump` identifié. Déploiement production le plus récent consulté : `ERROR`, code `git_info_fail`, source commit `1b350f3f677ffd6dcf03a2db65d29810579ff199`. Un déploiement antérieur est `READY`. Aucun log exploitable ne permet d'établir la cause racine. Pas de rollback, relance ni publication.

CB-01 reste OUVERT : les neuf versions distantes sont listées, mais la comparaison exacte aux migrations locales (noms, contenu et checksums) n'est pas achevée. BLOMP stockage reste bloqué faute de compte configuré. Le runtime autonome, la passerelle, RSI et la recette complète ne sont pas prouvés opérationnels.

Aucune modification de données métier, migration, permissions, identité, secret, fonction, worker, déploiement, publication ou fusion effectuée. Cette actualisation porte uniquement sur le registre documentaire.


## 19. Audit approfondi — 9 décembre 2026, 01:36–02:10 CET

### CB-01 — migrations et sources SQL
- Supabase distant : 9 versions dans `supabase_migrations.schema_migrations`.
- Dépôt `main` : 5 fichiers SQL dans `supabase/migrations`.
- Comparaison SQL normalisée (commentaires et espaces ignorés) : correspondances confirmées pour les versions distantes `20261205161535 blump_assistant_chat`, `20261205162356 blump_assistant_subagents`, `20261205170448 central_blomp_vault_storage`, avec respectivement les fichiers locaux `20261205170000_blump_assistant_chat.sql`, `20261205180000_blump_assistant_subagents.sql`, `20261205200000_central_blomp_vault_storage.sql`.
- Six versions distantes ne possèdent pas de correspondance SQL normalisée exacte parmi les cinq fichiers locaux : `20261205014547`, `20261205014559`, `20261205014702`, `20261205014824`, `20261205150230`, `20261205150326`. Deux fichiers locaux (`20261205010000_central_blump_core.sql`, `20261205020000_owner_memberships.sql`) n'ont pas non plus de correspondance individuelle exacte. Ils peuvent refléter un regroupement ou une révision, mais cela n'est pas prouvé.
- Le contrôle porte sur les corps SQL normalisés, pas sur une attestation cryptographique de checksum. CB-01 reste BLOQUÉ jusqu'à cartographie version-par-version documentée et validation de chaque divergence.

### SEC-01 — fonctions, RLS et grants
- Cinq fonctions `SECURITY DEFINER` du schéma public ; toutes exécutables par `authenticated`, aucune par `anon`, toutes avec `search_path = ''`.
- Trois fonctions de service (`get_blump_agent_prompt`, `get_or_create_blump_assistant_conversation`, `append_blump_assistant_messages`) exigent `is_blump_owner()`. Le helper `is_blump_owner()` vérifie lui-même une adhésion OWNER active. La cinquième, `request_blump_owner_access()`, exige une session authentifiée et ne crée qu'une adhésion au statut `invited` ; elle n'accorde pas l'accès OWNER actif.
- Les 15 tables `blump_private` ont RLS activée et aucune policy. Le contrôle des grants confirme aucun droit direct SELECT/INSERT pour `anon` ou `authenticated` sur ces tables. Les 15 constats Advisor `rls_enabled_no_policy` sont donc INFO dans cette configuration privée, pas une preuve d'exposition.
- Aucun grant, policy ou fonction n'a été modifié. Les tests négatifs sous identités anon/authenticated et le test d'accès OWNER restent à exécuter dans un environnement isolé.

### AG-01 / RT-01 — agents, OWNER et stockage
- Comptages SQL relus : 9 agents, 7 assistants, 0 tâche, 0 approbation OWNER, 0 adhésion dans `blump_private.owner_memberships`, 0 compte de stockage.
- Les trois Edge Functions (`central-assistant`, `blomp-storage-manager`, `claim-owner-invite`) sont listées ACTIVE. Cela ne prouve ni invocation réussie, ni worker continu.
- Sans adhésion OWNER active, les fonctions de conversation et de lecture des prompts restent verrouillées. Le stockage BLOMP reste bloqué faute de compte configuré.

### VERCEL-01 — diagnostic sans déploiement
- Déploiement CENTRAL de production `dpl_J8ZjmQtBXL7GrNt7EnDPny1Vrt1S` : `ERROR / git_info_fail`, source `main`, commit `1b350f3f677ffd6dcf03a2db65d29810579ff199`.
- Le commit existe bien dans GitHub. Les événements de build retournés sont vides.
- Le contexte Git Vercel du compte retourne `linkedProjects: []`. C'est un indice de liaison Git/projet absente ou non remontée, pas une preuve suffisante de cause racine. Le projet Vercel indique `live=false`.
- Aucun redéploiement, changement de liaison, alias, variable ou domaine effectué.

### TEST-01 / CI — preuves non destructives
- PR #18, tête `4e65f7a2cd4381059928cb87f88c79fc012e3419`, toujours OPEN/DRAFT/non fusionnée.
- GitHub Actions run `48197586631` : CI completed/success ; étapes unit tests, Deno type-check, build web terminées avec succès.
- Les vérifications CI ne remplacent pas un test de bout en bout contre les fonctions de production.

### Documentation à corriger ultérieurement
Le README `main` affirme encore qu'aucune connexion Supabase n'existe, tandis que le projet dédié Supabase est ACTIVE_HEALTHY et contient 9 migrations et 3 Edge Functions. `database/schema.sql` est marqué deprecated et pointe vers la migration canonique. Ne pas modifier le README avant revue OWNER et clarification de l'état réel du backend.

Aucune migration, donnée métier, permission, identité, secret, tâche, adhésion OWNER, compte de stockage, agent, worker, déploiement, domaine, alias ou fusion n'a été modifié pendant cet audit.

## 15. Actualisation de contrôle — 9 décembre 2026, 02:50 UTC

Contrôle complémentaire en lecture seule sur le dépôt, Supabase, Vercel, Cloudflare et PostHog.

### 15.1 Supabase — état relu en direct

- Projet central-blump : ACTIVE_HEALTHY, PostgreSQL 17.12, région eu-west-3.
- Historique distant : 9 migrations.
- Edge Functions actives : claim-owner-invite v3, blomp-storage-manager v1 et central-assistant v3 ; verify_jwt=true sur les trois.
- Agents : 9, tous planned ; assistants : 7 ; permissions d'agents non vides : 0.
- Tâches : 0 ; approbations OWNER : 0 ; adhésions OWNER : 0 ; invitations en attente : 1.
- Comptes de stockage Blomp : 0 ; routes de stockage : 0.
- La présence des fonctions Edge ne démontre pas la réussite d'un parcours fonctionnel ni une connexion Blomp. Aucun roundtrip de stockage n'a été exécuté.

### 15.2 Sécurité et performance — Advisors revérifiés

- Sécurité : 5 fonctions SECURITY DEFINER exécutables par authenticated ; 15 tables du schéma privé blump_private avec RLS activée sans policy.
- Les 15 tables privées vérifiées n'accordent aucun SELECT à anon ou authenticated ; les accès service_role cumulés sont limités aux appels serveur observés. Ne pas ajouter de policies génériques.
- Performance : 3 clés étrangères sans index couvrant ; 10 index signalés inutilisés. Les tables étant peu ou pas utilisées, ne pas supprimer ces index sur la seule base de l'advisor.
- Health Advisor : aucun finding.
- Les 5 fonctions SECURITY DEFINER doivent rester soumises à une revue de leurs corps, grants, search_path, tests non-OWNER et contrôles AAL2 avant toute évolution.

### 15.3 GitHub et CI

Inventaire : 13 PR ouvertes CENTRAL BLOMP, toutes en brouillon au moment du contrôle. Les dépendances de runtime, de queue, d'approbation, de stockage et de passerelle doivent être évaluées ensemble ; aucune fusion en lot.

- PR #19 feuille de route technologique : dernière modification au head 919e66c07d53416e103b6bd5024f85e6ada31cf2 ; CI run 48215831465 SUCCESS.
- PR #20 matrice Node.js 24/26 : head c0ac4ff38004020890d4d5aebd402d977f23ace4 ; CI run 48215287092 SUCCESS.
- Les succès CI valident les contrôles de dépôt sur les commits concernés, pas les connexions réelles, les agents, le stockage, la production ou les parcours OWNER.

### 15.4 Vercel — blocage confirmé

- L'équipe Vercel n'expose aucun projet relié à Git et aucune connexion d'origine dans le contexte consulté.
- CASH ZONE : dernier déploiement production observé ERROR, commit 57b621b470c776ba66cacc00302eefe2ea4d4242 ; un ancien déploiement READY dpl_AV81E6KM3PhSXz3pXzUHxp4rH24K reste présent parmi les candidats de rollback.
- CENTRAL BLOMP : dernier déploiement production observé ERROR, commit 1b350f3f677ffd6dcf03a2db65d29810579ff199 ; ancien déploiement READY dpl_DEuoJYTxyduTvtSt3dqF5N8yzqJ6 présent comme candidat de rollback.
- Les erreurs git_info_fail empêchent de considérer les derniers déploiements comme réussis. Ne pas reconnecter Git, promouvoir ou déployer sans validation OWNER et diagnostic des paramètres de projet.

### 15.5 Cloudflare — Workers présents mais non raccordés

- Deux scripts listés : cash-zone et spring-forest-a369.
- Les paramètres des deux scripts montrent bindings=[], aucun cron schedule, logpush=false.
- Liste des domaines Workers : vide ; liste des zones accessible au compte : vide ; aucune route Worker retournée.
- Le script cash-zone a des versions/déploiements enregistrés, mais aucune liaison à un domaine ou à un binding n'est démontrée. Ne pas conclure qu'il reçoit du trafic.
- Aucun changement de Worker, route, domaine, secret ou stockage n'a été effectué.

### 15.6 PostHog

- Le résumé de santé du projet PostHog actif renvoie 1 finding actif non snoozé : warning authorized_urls ; aucun autre type de finding dans ce résumé.
- Ne pas ajouter de domaines autorisés sans confirmation explicite de propriété et du domaine cible.
- Le projet PostHog connecté n'est pas encore associé de façon prouvée à CENTRAL BLOMP ou CASH ZONE ; ne pas mélanger les événements des deux applications.

### 15.7 RSI — périmètre et dépôt

- L'inventaire GitHub du compte relié expose deux dépôts seulement : lekmask/Cash-zone et lekmask/CENTRAL-BLUMP. Aucun dépôt RSI autonome n'est présent dans cet inventaire.
- La recherche du code RSI dans CENTRAL-BLUMP n'a retourné aucun fichier ; les occurrences dans CASH ZONE sont des références documentaires ou des correspondances textuelles non suffisantes pour prouver un module RSI livré.
- RSI reste donc un chantier d'interface à intégrer dans le même espace de pilotage économique/financier, sans créer une application séparée : KO/Coca-Cola, pétrole, cryptomonnaies, OKX, indicateurs RSI 7/14/21, historique et commandes en lecture seule au départ.

Aucune migration, invitation OWNER, permission, adhésion, compte Blomp, route Cloudflare, configuration PostHog, liaison Git Vercel, fusion ou publication n'a été modifiée pendant ce contrôle.
### 15.8 Vérification des alias Vercel — précision

- Les alias canoniques cash-zone-krs93bangbang-8237.vercel.app et cash-zone-taupe.vercel.app sont attachés à l'ancien déploiement CASH ZONE READY dpl_AV81E6KM3PhSXz3pXzUHxp4rH24K.
- Le dernier déploiement CASH ZONE ERROR porte l'alias cash-zone-git-main-krs93bangbang-8237.vercel.app ; cet alias est distinct des alias canoniques précédents.
- L'alias canonique central-blump.vercel.app est attaché à l'ancien déploiement CENTRAL BLOMP READY dpl_DEuoJYTxyduTvtSt3dqF5N8yzqJ6.
- Le dernier déploiement CENTRAL BLOMP ERROR porte l'alias central-blump-git-main-krs93bangbang-8237.vercel.app, distinct de l'alias canonique.
- Les résultats des deux endpoints Vercel ne concordent pas entièrement : list_deployment_aliases associe les alias canoniques aux anciens déploiements READY et ne retourne que l'alias git-main pour les derniers ERROR, tandis que get_deployment inclut les deux alias dans ses métadonnées. L'affectation active des domaines canoniques doit donc être confirmée dans les réglages Domains avant de déclarer le site en ligne ou hors ligne. La réponse HTTP n'a pas été confirmée par le navigateur de contrôle. Ne pas promouvoir ni réassigner les alias sans test et validation OWNER.