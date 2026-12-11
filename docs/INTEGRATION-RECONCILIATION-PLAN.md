# CENTRAL-BLUMP — plan de réconciliation contrôlée

Relevé GitHub : 2026-12-11. Préparation uniquement; aucune fusion, migration ou publication.

## État observé
- Branche intégration : 1 commit en avance et 0 en retard sur main (le registre de finalisation).
- PR #17 (publication Pages manuelle) : ouverte, non draft, mergeable=false; build réussi, job deploy ignoré. Aucun déploiement.
- PR #18 (registre de réconciliation) : ouverte en draft; CI réussie sur le HEAD consulté.
- Les PR de queue et stockage contiennent des brouillons SQL et des tests de source; ceux-ci ne prouvent pas l'exécution PostgreSQL ni la sécurité des fonctions en base.

## Séquence sûre
1. Identifier précisément pourquoi #17 est non mergeable; ne pas remplacer ni désactiver la protection de publication.
2. Vérifier que le workflow Pages ne publie que sur workflow_dispatch depuis main, avec permissions minimales.
3. Tester les SQL de queue/approbation et stockage sur base jetable : concurrence, idempotence, expiration des leases, anti-rejeu, grants et rollback.
4. Confirmer que chaque tâche exige une approbation OWNER liée au payload et que seuls les agents actifs possédant la capacité peuvent être claimés.
5. Valider le protocole CASH ZONE ↔ BLOMP : signature, timestamp, nonce, scopes, quotas et journalisation.
6. Tester intégrité/restauration Blomp sur stockage de test; conserver toutes les écritures mémoire désactivées par défaut.
7. Publier une matrice d'intégration et de dépendances pour GLOBAL OWNER CENTER; les iPhones restent des clients de commande/approbation, pas des workers ni des clients directs Supabase.

## Interdictions
Pas de migration distante, écriture/suppression Blomp, activation de worker, merge ou publication sans validation OWNER distincte. Budget zéro euro.
