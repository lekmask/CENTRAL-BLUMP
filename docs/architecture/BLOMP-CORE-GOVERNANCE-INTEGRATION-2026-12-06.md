# BLOMP CORE — gouvernance et contrat d'intégration

Date : 6 décembre 2026  
Branche : `docs/blomp-core-governance-2026-12-06`  
Statut : proposition documentaire — aucun changement de production

## 1. Noms et responsabilités

- **BLOMP** désigne l'écosystème.
- **BLOMP CORE** désigne le moteur technique commun visé : sécurité, API, orchestration, coordination et mécanismes de cohérence. Sa disponibilité comme service déployé n'est pas établie.
- **CENTRAL BLOMP** est la plateforme centrale de contrôle, de gouvernance OWNER, d'agents, d'assistants, de mémoire, de tâches, d'approbations et d'audit.
- **CASH ZONE** est un système métier autonome, conservant son dépôt, sa base, ses utilisateurs, ses wallets, ses transactions et ses règles métier.
- **Blomp** est un fournisseur externe de stockage S3/FTP, distinct de l'écosystème BLOMP.

Les noms techniques historiques `central-blump`, `blump_private` et les identifiants de fonctions ne doivent pas être renommés globalement. Toute évolution de nom doit être traitée comme une migration dédiée avec compatibilité, tests, plan de retour arrière et approbation explicite.

## 2. Séparation des domaines

CENTRAL BLOMP ne devient pas propriétaire des données métier CASH ZONE. CASH ZONE reste propriétaire des profils, portefeuilles, transactions, missions, récompenses et retraits. CENTRAL BLOMP ne reçoit que les commandes, états ou résultats explicitement autorisés et nécessaires à ses fonctions de coordination.

Les dépôts et projets Supabase demeurent distincts. Aucune connexion directe depuis un navigateur ou un agent non autorisé vers le projet opposé n'est admise. Les secrets, rôles, politiques RLS et journaux restent séparés.

## 3. Contrat de passerelle

Toute communication inter-projets doit utiliser une API serveur-à-serveur explicitement autorisée et versionnée, avec :

- authentification mutuelle ou identité de service vérifiable ;
- scopes minimaux, contrôle de ressource et validation OWNER/AAL2 pour les actions sensibles ;
- schémas de requête/réponse versionnés et validation stricte ;
- clé d'idempotence, identifiant de corrélation, horodatage et expiration anti-rejeu ;
- limites de taille, de fréquence et de données transférées ;
- audit append-only, erreurs explicites et suivi des états ;
- approbation OWNER pour toute action à impact financier, identité, secret ou permission ;
- tests de contrat, tests négatifs, tests de reprise et procédure de révocation.

Aucune clé `service_role`, clé fournisseur, clé Telegram ou credential de stockage ne doit être transmis au navigateur, à une conversation ou à un dépôt.

## 4. Cohérence et transactions distribuées

Une transaction PostgreSQL est atomique dans sa base. Deux projets Supabase indépendants ne partagent pas une transaction ACID native. Pour une opération répartie, employer un modèle outbox/saga : commande durable, identifiant idempotent, accusé de réception, journal des étapes, reprise bornée, compensation explicite et rapprochement périodique.

Ne pas présenter une séquence multi-projets comme un commit atomique global. Chaque étape doit avoir un état observable : `PENDING`, `PROCESSING`, `SUCCEEDED`, `FAILED`, `COMPENSATING` ou `COMPENSATED` (les valeurs finales devront être alignées sur le contrat effectivement implémenté).

Les opérations financières restent exécutées et validées dans CASH ZONE. CENTRAL BLOMP peut coordonner une demande autorisée, mais ne doit jamais modifier directement un wallet ou un solde CASH ZONE.

## 5. État de preuve et limites actuelles

Au dernier audit en lecture seule du 6 décembre 2026 :

- le projet Supabase CENTRAL BLOMP est actif et dispose d'un schéma privé `blump_private` ;
- l'accès `USAGE` au schéma privé était refusé aux rôles `anon` et `authenticated` lors du contrôle ciblé ;
- cinq fonctions `SECURITY DEFINER` accessibles à `authenticated` ont été examinées, avec contrôles OWNER dans les définitions consultées ; les chemins complets d'invitation et de mutation OWNER restent à examiner ;
- le service API local du dépôt répond encore en mode scaffold et annonce les intégrations Supabase et Blomp désactivées ;
- la table `integration_messages` existe dans le modèle mais aucune preuve d'échange CASH ZONE ↔ CENTRAL BLOMP en production n'a été établie ;
- le gestionnaire de stockage central utilise le Vault central, mais aucun compte configuré ni test aller-retour n'a été démontré ;
- le gestionnaire Blomp CASH ZONE utilise encore des références de secrets dans le Vault CASH ZONE. La centralisation n'est donc pas terminée et ne doit pas être simulée par un déplacement de secrets sans plan de transition ;
- le dernier déploiement Vercel CENTRAL BLOMP observé était en erreur ; la cause précise n'est pas établie.

Ces constats sont un état de référence, pas une certification de sécurité. Revalider avant toute décision.

## 6. Contrôles de sécurité prioritaires

1. Auditer chaque fonction `SECURITY DEFINER` : propriétaire, `search_path`, grants, validation d'identité, rôle, AAL2, contrôle de ressource, gestion des erreurs et exposition de données.
2. Examiner les fonctions d'invitation, d'approbation et de mutation des adhésions OWNER.
3. Examiner les grants effectifs des tables privées, vues, séquences et fonctions ; ne pas déduire une exposition du seul avertissement d'un scanner.
4. Auditer les politiques RLS, leurs combinaisons OR, les tables sans policy explicite et les accès de service.
5. Vérifier la rotation et l'accès aux secrets sans afficher leurs valeurs.
6. Tester la sauvegarde et la restauration dans un environnement isolé avant toute activation de stockage.
7. Documenter les événements d'audit, la rétention, l'intégrité et les procédures de réponse à incident.

## 7. Garde-fous de changement

Ce document n'autorise aucun déploiement, migration, modification SQL, changement de rôle OWNER, déplacement ou rotation de secret, activation d'agent/worker, tâche planifiée, fusion de branche ou modification de CASH ZONE.

Toute opération sensible doit être demandée séparément et préciser : environnement, ressource, changement exact, justification, prérequis, sauvegarde, tests, impact, approbation OWNER et retour arrière.

## 8. Critères d'acceptation avant mise en service

- contrats versionnés et testés ;
- authentification et scopes testés positivement et négativement ;
- idempotence prouvée par rejeu de messages ;
- compensation prouvée sur échec intermédiaire ;
- audit corrélé de bout en bout ;
- aucune donnée non autorisée transmise ;
- secrets non exposés et rotation documentée ;
- sauvegarde restaurée en environnement isolé ;
- revue sécurité et approbation OWNER ;
- déploiement preview vérifié avant toute proposition de production.

**État de livraison :** document créé dans une branche dédiée. Aucun code, schéma, secret, compte, donnée utilisateur ou déploiement n'a été modifié.
