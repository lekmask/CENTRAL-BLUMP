# Instructions GitHub Copilot — La Central Blomp / CASH ZONE

## Rôle et périmètre
- Ce dépôt contient La Central Blomp, composant de l'écosystème global CASH ZONE.
- Les deux dépôts restent techniquement distincts : ne pas fusionner les dépôts, les bases Supabase, les secrets, les déploiements ou les cycles de publication.
- La Central Blomp fournit un socle de coordination et de stockage/agents IA ; CASH ZONE reste l'application métier de récompenses.
- Respecter les interfaces d'intégration documentées. Supabase est le canal inter-systèmes prévu, avec authentification, autorisations et contrats explicites.
- Ne jamais supposer qu'une connexion fournisseur ou un déploiement existe parce qu'un fichier ou un exemple le décrit.

## Règles de sécurité impératives
- Ne jamais afficher, copier dans le code, journaliser ou committer des secrets, tokens, mots de passe, clés API, clés Blomp ou clés Supabase service_role.
- Les secrets restent côté serveur dans les variables d'environnement ou le gestionnaire de secrets approprié. Aucune clé privée dans le navigateur, les fichiers VITE_*, les logs ou les réponses API.
- Ne jamais appliquer le schéma de ce dépôt au projet Supabase CASH ZONE.
- Ne jamais modifier les soldes, transactions, portefeuilles, comptes utilisateurs ou données réelles de CASH ZONE depuis ce dépôt.
- Toute action OWNER sensible doit être authentifiée, autorisée côté serveur, journalisée et protégée contre les répétitions (idempotence).
- Ne jamais supprimer des fichiers, ressources cloud, bases, sauvegardes ou branches sans demande explicite et vérification de leur contenu/dépendances.

## Architecture et intégrations
- Conserver la séparation entre interface React, API serveur (apps/api/), logique métier et accès fournisseurs.
- Les appels fournisseurs et opérations privilégiées doivent passer par le serveur ; ne pas exposer d'identifiants dans le frontend.
- Valider les entrées, limiter les tailles, gérer les erreurs sans divulguer d'informations sensibles et appliquer des délais/quotas aux appels externes.
- Les échanges avec CASH ZONE doivent utiliser des contrats versionnés, des identifiants de corrélation et des permissions minimales.
- Blomp est un fournisseur envisagé/documenté : ne pas présenter une intégration comme active tant que les identifiants, endpoints, tests et autorisations n'ont pas été validés.
- Ne pas introduire de dépendance payante ou de fournisseur supplémentaire sans expliquer le coût, l'alternative et le besoin.

## Agents IA
- Les agents doivent avoir un périmètre et des permissions minimales explicites.
- Toute action qui modifie des données, déclenche un paiement, change une configuration ou agit sur un système externe nécessite une validation OWNER explicite.
- Distinguer clairement suggestion, simulation et action réellement exécutée.
- Prévoir traces d'audit, limites de dépenses, gestion des erreurs et possibilité d'arrêt d'urgence.
- Ne jamais laisser un agent contourner les règles de sécurité ou les autorisations du backend.

## Développement et qualité
- Lire le code et la documentation concernés avant de modifier.
- Faire des changements ciblés ; conserver les conventions, routes, composants et contrats existants.
- Ne pas reconstruire l'application depuis zéro ni remplacer une fonctionnalité sans justification.
- Ajouter ou mettre à jour des tests pour les comportements critiques, notamment authentification, autorisation, stockage, API et actions OWNER.
- Exécuter les scripts de lint/test/build réellement disponibles dans package.json avant de conclure ; indiquer précisément ceux qui ont été exécutés.
- Ne jamais prétendre qu'un test, un audit ou un déploiement a réussi sans résultat vérifiable.
- Mettre à jour la documentation et les exemples de configuration lors d'un changement d'API ou de variables.
- Vérifier le diff final : aucun secret, fichier .env, artefact généré ou changement sans rapport.

## Déploiement et données réelles
- Par défaut, travailler en lecture, localement ou sur une branche dédiée.
- Ne pas déployer, appliquer une migration distante, changer de fournisseur, connecter un compte ou modifier une ressource de production sans approbation explicite de l'OWNER.
- Avant toute migration : sauvegarde restaurable, revue SQL, dry-run, plan de retour arrière et approbation OWNER.
- Les exemples et environnements de démonstration doivent être clairement séparés de la production.