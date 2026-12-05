# Sécurité initiale

- Aucun secret dans le frontend, le dépôt, les journaux ou les fichiers partagés.
- Utiliser un gestionnaire de secrets côté serveur.
- Séparer strictement les projets et identifiants CENTRAL BLUMP et CASH ZONE.
- Appliquer le moindre privilège et RLS sur les tables exposées.
- Les rôles et permissions ne doivent jamais provenir de métadonnées utilisateur modifiables.
- Journaliser les approbations OWNER et les actions sensibles.
- Les URLs de téléchargement doivent être temporaires et limitées à l'objet autorisé.
- Ne pas supprimer un compte ou un fichier distant automatiquement.
- Faire auditer et tester toute migration avant application.
