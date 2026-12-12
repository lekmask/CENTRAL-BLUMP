# CB-01 — Réconciliation des migrations CENTRAL BLOMP

Date du contrôle : 9 décembre 2026, 13:09 CET  
Dépôt : `lekmask/CENTRAL-BLUMP`  
Branche : `audit/reconciliation-2026-12-08`  
Projet Supabase : `mudinaanjnmzsnqeqfvo` (eu-west-3)  
Portée : documentation et comparaison en lecture seule. Aucun SQL n'a été appliqué.

## Résultat exécutif

- Historique distant relu directement : **9 migrations**.
- Dossier local `supabase/migrations` sur `main` : **5 fichiers SQL**.
- Correspondances de contenu exactes confirmées par comparaison MD5 déjà consignée dans le registre :
  - 3 fichiers locaux correspondent exactement à 3 versions distantes (timestamps différents).
  - 2 fichiers locaux ne correspondent pas exactement à une migration distante individuelle.
- 6 versions distantes ne disposent pas d'un fichier local distinct correspondant.
- **CB-01 reste ouvert** : l'historique local ne représente pas encore fidèlement les neuf versions distantes. Aucun renommage, réécriture, marquage d'application ou rejeu n'est autorisé sur la seule base de ce rapport.

## 1. Historique distant faisant autorité

Liste relue depuis `supabase_migrations.schema_migrations` le 9 décembre 2026 :

| Version distante | Nom distant | Fichier local | Résultat |
|---|---|---|---|
| 20261205014547 | central_blump_core_schema_v1 | 20261205010000_central_blump_core.sql | Différent ; fichier local composite |
| 20261205014559 | central_blump_indexes_and_agent_assistants_v1 | 20261205010000_central_blump_core.sql | Différent ; éléments regroupés dans le fichier local core, équivalence complète non prouvée |
| 20261205014702 | central_blump_owner_memberships_v1 | 20261205020000_owner_memberships.sql | Différent ; divergence métier importante |
| 20261205014824 | central_blump_owner_identity_reservation | Aucun fichier local distinct | Source locale absente |
| 20261205150230 | secure_owner_invites_server_only | Aucun fichier local distinct | Source locale absente |
| 20261205150326 | add_atomic_owner_invite_claim | Aucun fichier local distinct | Source locale absente |
| 20261205161535 | blump_assistant_chat | 20261205170000_blump_assistant_chat.sql | **Contenu exact** |
| 20261205162356 | blump_assistant_subagents | 20261205180000_blump_assistant_subagents.sql | **Contenu exact** |
| 20261205170448 | central_blomp_vault_storage | 20261205200000_central_blomp_vault_storage.sql | **Contenu exact** |

## 2. Fichiers locaux inspectés sur main

| Fichier | Git blob SHA | Mapping |
|---|---|---|
| `20261205010000_central_blump_core.sql` | `9cca6cc7965490e99838d3b0476690d180771d91` | Composite / divergent, voir ci-dessous |
| `20261205020000_owner_memberships.sql` | `8e0e3b11c6183abeb8745d948635a26c14b6a5fc` | Divergent de 20261205014702 |
| `20261205170000_blump_assistant_chat.sql` | `56b5a99cd5f05128958bc93ebd99cb069146d462` | Exact avec 20261205161535 |
| `20261205180000_blump_assistant_subagents.sql` | `970c2373e29810c86241a8b4d67d2c7c50c37f37` | Exact avec 20261205162356 |
| `20261205200000_central_blomp_vault_storage.sql` | `4eae77847667af26cfec5a4f9d9d4191` | Exact avec 20261205170448 |

Les trois correspondances exactes sont celles attestées par les MD5 consignés dans le registre principal. Ces MD5 sont des éléments de preuve de comparaison du contenu SQL capturé, pas un mécanisme d'authentification de l'historique distant.

## 3. Divergences à traiter

### 3.1 Core et index/assistants

Le fichier local `20261205010000_central_blump_core.sql` contient notamment le schéma privé, les tables de base, les index et des insertions d'agents/assistants. L'historique distant distingue :
- `central_blump_core_schema_v1` ;
- `central_blump_indexes_and_agent_assistants_v1`.

Le fichier local ne doit pas être déclaré équivalent aux deux migrations par simple ressemblance ou regroupement. Il faut produire une comparaison sémantique structurée objet par objet (tables, colonnes, contraintes, index, fonctions, policies, grants, données d'initialisation) et documenter les différences. Ne pas réordonner ou rejouer ce fichier.

### 3.2 Owner memberships — divergence de statut par défaut

Le fichier local `20261205020000_owner_memberships.sql` déclare le statut par défaut `invited`. Le SQL distant de `20261205014702` déclare le statut par défaut `active` et journalise la création de la table. Le fichier local n'est donc pas une copie de la migration distante.

Cette différence est sensible pour le bootstrap OWNER. Ne pas modifier le statut distant, créer une adhésion OWNER, promouvoir un compte ou changer le mécanisme d'invitation dans le cadre de CB-01.

### 3.3 Trois migrations d'invitation OWNER absentes du dossier local

Les versions distantes suivantes ne possèdent pas de fichier local distinct :
- `20261205014824 central_blump_owner_identity_reservation` : crée le registre d'invitations et réserve l'identité primaire ;
- `20261205150230 secure_owner_invites_server_only` : verrouille l'accès client et réserve l'accès au serveur ;
- `20261205150326 add_atomic_owner_invite_claim` : ajoute la fonction atomique de réclamation d'invitation.

Le SQL de ces migrations est visible dans l'historique distant Supabase. Il doit être restauré comme source historique uniquement après export et revue des corps SQL complets, en préservant la version et l'ordre distants. **Restaurer un fichier historique dans Git ne signifie jamais le rejouer sur la base.**

## 4. Plan de correction sans risque

1. Exporter à nouveau les neuf corps SQL distants complets, dans l'ordre exact, depuis la source Supabase ; conserver version, nom et texte brut dans un dossier de preuve hors des migrations actives.
2. Calculer SHA-256 localement pour chaque corps exporté et chaque source Git ; conserver aussi la méthode de normalisation si une comparaison normalisée est utilisée.
3. Pour les trois correspondances exactes, documenter explicitement l'alias entre timestamp distant et nom local ; ne pas changer les versions distantes.
4. Pour les deux fichiers divergents, produire un diff sémantique par objet et déterminer s'il s'agit d'une migration composite, d'une révision ou d'une source ancienne. Aucun remplacement automatique.
5. Pour les trois migrations OWNER absentes, restaurer les sources historiques exactes dans un emplacement d'archive documentaire distinct ; revue de secrets et données personnelles avant commit.
6. Construire un projet Supabase de test isolé et vide, puis vérifier que la reconstruction complète des neuf migrations produit le schéma attendu. Ne pas utiliser le projet de production comme environnement de rejeu.
7. Comparer les catalogues du projet isolé avec les objets de production en lecture seule ; documenter les différences de données d'initialisation sans copier d'identité ni de données métier.
8. Présenter le mapping, les diffs et les résultats de reconstruction à OWNER. Toute migration additive ou correction de production nécessitera une approbation distincte.

## 5. Interdictions maintenues

- Pas de `db push`, `db reset`, `migration up`, `migration repair` ni `apply_migration` sur le projet connecté.
- Pas de changement de version dans `supabase_migrations.schema_migrations`.
- Pas de suppression ou réécriture des cinq fichiers actuels avant comparaison.
- Pas de création ou promotion d'adhésion OWNER.
- Pas de modification des invitations, grants, policies, fonctions, agents, comptes de stockage ou secrets.
- Pas de fusion de PR, déploiement ou publication.

## 6. Critère de clôture CB-01

CB-01 ne pourra être marqué terminé que lorsque :
- les 9/9 migrations distantes auront une source locale historique vérifiée ;
- les 5 fichiers existants auront une destination documentée (exact, alias, composite, supersédé ou à archiver) ;
- les différences de statut OWNER et de sécurité des invitations seront expliquées et validées ;
- une reconstruction isolée aura réussi ;
- les preuves et le plan auront été approuvés par OWNER.

**Statut actuel : EN COURS — aucune modification de production effectuée.**
