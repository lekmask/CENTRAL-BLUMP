# Architecture cible

## Principes
1. CENTRAL BLUMP fonctionne indépendamment de CASH ZONE.
2. Supabase CENTRAL BLUMP est le seul canal d'échange avec CASH ZONE.
3. Blomp ne sert qu'au stockage des objets, jamais d'hôte pour les agents IA.
4. Le navigateur ne reçoit jamais de secret fournisseur ou de clé service_role.
5. Les actions sensibles exigent une approbation OWNER vérifiable.

## Composants
- Interface React responsive (web/mobile).
- API serveur : identité, autorisation, index de fichiers, transferts et appels fournisseurs.
- Supabase dédié : comptes, index, métadonnées, tâches, permissions, événements et audit.
- Blomp : objets binaires, archives et sauvegardes.
- IA centrale : orchestration des agents et mémoire.
- BLUMP IA LIAISON : seul agent habilité à échanger avec le contremaître CASH ZONE via Supabase.

## Stockage multi-comptes
Le multi-compte est un index logique piloté par l'API. Il ne prétend pas fusionner nativement les quotas fournisseurs. Chaque objet garde son fournisseur, compte, clé distante, taille, empreinte et version.

## Transferts
Prévoir téléversement reprenable, contrôle SHA-256, tentatives limitées, reprise après erreur, détection de conflit et journal d'audit. Les suppressions physiques sont bloquées sans approbation OWNER.

## Étapes non réalisées
Authentification réelle, création du projet Supabase indépendant, schéma validé, adaptateur Blomp vérifié, téléversements, agents IA, tests d'intégration, publication.
