# GLOBAL OWNER CENTER — intégration CENTRAL-BLUMP

Branche isolée : `integration/global-owner-center-2026-12-11`
Dépôt : CENTRAL-BLUMP (indépendant)

## Mission
CENTRAL-BLUMP fournit la mémoire et le stockage Blomp. Il reste isolé de CASH ZONE et d'OCTOPUS : aucune base, identité, clé ou donnée privée n'est fusionnée.

## PR et issue à traiter
- Issue #4 : critères de finalisation et état de référence.
- PR #14 : protocole gateway signé BLOMP ↔ CASH ZONE.
- PR #17 : publication GitHub Pages avec approbation manuelle.
- PR #18–#21 : contrôles complémentaires de sécurité, CI et publication à réconcilier avec les PR actives.

## Constats de revue
- #14 est ouverte, en brouillon et signalée fusionnable au dernier contrôle ; ce signal ne constitue pas une validation sécurité.
- #17 est ouverte, non brouillon et signalée non fusionnable au dernier contrôle.
- L'état documentaire précédemment consulté décrit des agents planifiés, aucun compte Blomp connecté et un panneau de stockage en démonstration. Cela doit être confirmé par une recette authentifiée.
- Aucun statut CI exploitable n'a été retourné pour les têtes de PR lors de cette revue.

## Critères de sortie
- [ ] Session OWNER authentifiée et permissions vérifiées côté serveur.
- [ ] Signatures gateway vérifiées : horodatage, expiration, anti-rejeu, audience, rotation et refus par défaut.
- [ ] Tests d'isolation : aucune lecture/écriture croisée non autorisée avec CASH ZONE ou OCTOPUS.
- [ ] Compte Blomp existant connecté uniquement après action OWNER ; aucun compte créé ni secret demandé dans Git.
- [ ] Tests réels d'upload, lecture, intégrité, sauvegarde et restauration avec preuves.
- [ ] Fournisseur IA gratuit et quota applicable vérifiés avant activation ; aucun basculement payant.
- [ ] Démo clairement identifiée tant que la recette bout en bout n'est pas passée.
- [ ] Publication manuelle soumise à approbation distincte OWNER.

## Limites d'autorisation
Aucune migration distante, connexion Blomp, modification de secrets, fusion, publication ou dépense n'est autorisée par ce dossier.
