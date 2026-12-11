# CENTRAL-BLUMP — audit approfondi de la préparation

Date : 2026-12-11. Revue statique des patches et documents GitHub; aucune exécution SQL ni opération de stockage.

## État
- Branche d'intégration : 2 commits ahead, 0 behind main.
- PR #10 queue : brouillon SQL et tests de contrats statiques. Le SQL impose une approbation OWNER liée au digest, agent actif et permission exacte au moment de l'enqueue et du claim; leases manquants/expirés récupérés. Les sept agents déclarés planned dans l'audit cité signifient qu'aucune tâche ne doit être claimée avant activation OWNER. Pas de test PostgreSQL réel.
- PR #11 stockage : RPC étroites SECURITY DEFINER pour policy/audit et contrôle d'erreurs dans le manager. Pas de test S3/Blomp réel. Une mutation Blomp externe n'est pas atomique avec PostgreSQL; toute erreur d'audit nécessite réconciliation.
- PR #14 passerelle : validation Ed25519, canonicalisation et allowlist lecture seule présentes. Anti-rejeu durable non implémenté : nonce non persisté; pas d'Edge Function, d'ACK signé, de dispatch ni de stockage de messages.
- PR #17 publication Pages manuelle : ouverte, non mergeable; build réussi, job deploy skipped. Aucune publication.
- PR #18 registre : draft; CI du HEAD consulté réussie.

## Points de revue SQL à vérifier sur base jetable
1. Confirmer noms/types/contraintes des colonnes et tables existantes, schéma/owner, search_path, ACL et signatures exactes des fonctions.
2. Tester concurrence SKIP LOCKED, unicité idempotency, doubles approbations, payload digest immuable, approbation expirée/rejetée, bail expiré/null, mauvais worker, retry et dead-letter.
3. Tester rollback complet si un événement d'audit échoue après mutation; vérifier que toutes les opérations de métadonnées et audit sont dans la même transaction PostgreSQL.
4. Pour les RPC de policy/audit, vérifier le propriétaire SECURITY DEFINER, privilèges minimaux, validation des paramètres, actor attribution et absence d'accès client.
5. Ajouter anti-rejeu durable à la passerelle : nonce unique atomique, fenêtre temporelle, idempotency persistée et réponse signée; les tests unitaires seuls ne suffisent pas.
6. Tester Blomp sur un compte/bucket de test sans toucher aux données mémoire réelles; aucun write/delete réel n'est autorisé.

## État des preuves
Aucun SQL appliqué, aucune migration distante, aucun worker activé, aucun compte Blomp écrit, aucune donnée supprimée, aucune publication. Les tests statiques et CI ne prouvent pas le comportement PostgreSQL/Blomp en production.
