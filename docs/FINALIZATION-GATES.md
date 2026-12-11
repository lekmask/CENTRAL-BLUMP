# CENTRAL-BLUMP — registre de finalisation et portes OWNER

Date du relevé : 2026-12-11. Branche isolée créée depuis `main`; aucune modification de production ou de données n'est impliquée.

## État Git constaté
- Branche : `integration/global-owner-center-central-blump-2026-12-11`.
- Comparaison initiale avec `main` : identique (0 en avance, 0 en retard) avant ajout de ce registre.
- PR ouvertes observées : #17 contrôle manuel avant publication Pages; #18 registre de réconciliation; #14 protocole de passerelle signée CASH ZONE ↔ BLOMP; #16 orchestration persistante OWNER; #10 et #11 garde-fous de queue, état agent et audit stockage.
- Liens : https://github.com/lekmask/CENTRAL-BLUMP/pulls.

## Priorités de préparation
1. P0 — Queue durable : transitions d'état, leases, fencing, idempotence, reprise, dead-letter et concurrence.
2. P0 — Mandat OWNER : approbation explicite, identité, portée, expiration et révocation; aucun message QUEUED ne doit être présenté comme exécuté.
3. P0 — Passerelle CASH ZONE ↔ BLOMP : signature, timestamp, nonce anti-rejeu, scopes, quotas et journalisation; tests de rejeu et de signature invalide.
4. P1 — Blomp : séparation des comptes, chiffrement, intégrité, restauration et audit lecture seule avant toute écriture.
5. P1 — Registre agents/outils : capacités déclarées, permissions minimales, statut observé séparé du statut souhaité.
6. P1 — CENTRAL OWNER Center : exposition des tâches, dépendances, événements et rapports, sans accès direct des iPhones à Supabase.
7. P1 — CI : tests de contrat, sécurité, build et compatibilité Node LTS; vérifier les résultats actuels des PR ouvertes.
8. P2 — Publication Pages : garder le déclenchement manuel et obtenir approbation distincte avant chaque publication.

## Portes d'approbation obligatoires
- Aucun accès/écriture/suppression Blomp réel sans autorisation explicite spécifique.
- Aucune migration distante sans validation distincte après présentation du plan et du rollback.
- Aucune fusion GitHub sans validation distincte.
- Aucune publication production/Pages sans validation distincte.
- Budget zéro euro; pas d'achat, d'upgrade ou de service payant.

## Définition de terminé
Tests de concurrence et anti-rejeu réussis, état de file cohérent, autorisations OWNER vérifiées, intégrité et restauration testées en environnement isolé, intégration CASH ZONE prouvée, recette mobile et publication approuvée séparément.
