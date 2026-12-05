# Feuille de route

## Réalisé
- [x] Dépôt CENTRAL-BLUMP initialisé.
- [x] Interface React responsive de démonstration.
- [x] API locale de démonstration et tests unitaires écrits.
- [x] Projet Supabase indépendant créé : `mudinaanjnmzsnqeqfvo`, région `eu-west-3`.
- [x] Schéma privé `blump_private` appliqué : 12 tables, RLS activé et droits clients révoqués.
- [x] 7 agents de base enregistrés et 7 assistants associés.
- [x] Journaux d'audit et index de clés étrangères créés.
- [x] Workflow GitHub Actions de test/build ajouté.

## Non encore opérationnel
- [ ] Authentification OWNER et attribution d'identité/permissions.
- [ ] Passerelle serveur sécurisée et clés serveur stockées dans un gestionnaire de secrets.
- [ ] Compte(s) Blomp : capacité/API d'accès à vérifier avec le fournisseur.
- [ ] Adaptateur Blomp, transferts, checksum, reprise et restauration testés.
- [ ] Mémoire IA avec fournisseur de modèle et politique de conservation.
- [ ] Liaison CASH ZONE via une interface Supabase autorisée et authentifiée.
- [ ] Exécution réelle des tests et compilation dans GitHub Actions.
- [ ] Tests de sécurité, charge, sauvegarde/restauration et publication.

## Garde-fous
- Ne jamais appliquer les migrations à CASH ZONE.
- Ne pas stocker de secrets dans le dépôt, le navigateur, Blomp ou les logs.
- Ne pas supprimer de fichier/compte sans approbation OWNER.
- Aucun déploiement public avant validation de sécurité et accord OWNER.
