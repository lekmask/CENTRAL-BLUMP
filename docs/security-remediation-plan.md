# CENTRAL BLOMP — plan de remédiation sécurité

Date de préparation : 2026-12-08
Branche : security/hardening-review-2026-12-08
Base : main

## Objectif
Préparer un durcissement progressif et vérifiable du socle API, sans toucher à la production, aux données Supabase, aux secrets, ni au déploiement.

## Constats confirmés dans le code examiné
- `apps/api/src/policy.mjs` bloque certaines actions sensibles et les actions `admin:` pour les rôles non-owner, mais autorise par défaut les autres actions.
- `apps/api/src/server.mjs` expose `POST /policy/check` sans authentification visible dans ce fichier.
- CORS autorise actuellement une origine locale codée en dur.
- La route `/policy/check` renvoie le résultat de la politique, mais aucune preuve de session ou d'identité authentifiée n'est visible dans le fichier examiné.

## Plan de correction proposé
1. Cartographier toutes les actions réellement appelées par le frontend et les agents.
2. Définir un catalogue explicite d'actions autorisées, avec rôle minimal requis.
3. Refuser toute action inconnue ou tout rôle absent/invalide (deny by default).
4. Ne jamais accepter `actorRole` comme preuve d'identité venant directement du client ; dériver l'identité et le rôle d'une session/token vérifié côté serveur.
5. Séparer les contrôles d'autorisation des contrôles d'approbation OWNER pour les opérations sensibles.
6. Définir les origines CORS depuis une configuration serveur contrôlée, avec refus des origines non prévues.
7. Ajouter validation stricte du JSON, taille maximale du corps, réponses d'erreur non bavardes et journalisation sans secrets.
8. Ajouter tests positifs et négatifs : action inconnue, rôle absent, rôle falsifié, utilisateur non authentifié, action admin, action sensible sans approbation, origine CORS non autorisée.
9. Exécuter les tests et revue de sécurité sur cette branche.
10. Présenter le diff et les résultats à OWNER avant fusion, migration ou déploiement.

## Garde-fous
- Aucun accès ou changement de données de production.
- Aucune migration Supabase appliquée.
- Aucun secret copié dans le dépôt.
- Aucun déploiement ou publication.
- Aucun changement des soldes, comptes ou données CASH ZONE.
- Toute correction touchant aux autorisations ou aux données reste soumise à revue et validation explicite.

## Dépendances à lever avant implémentation complète
- Confirmer le mécanisme d'authentification retenu pour l'API.
- Identifier la source d'autorité des rôles OWNER / admin / agent / utilisateur.
- Recenser les actions utilisées par le frontend et les workers.
- Vérifier les tests et workflows réellement présents dans le dépôt.
