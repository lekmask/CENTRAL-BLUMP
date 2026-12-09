# CENTRAL BLUMP — recette d'intégration AAL2 sur base jetable

Date : 9 décembre 2026  
Référence : PR #12 (garde serveur AAL2), PR #22 (parcours TOTP UI)  
Statut : plan de test uniquement. À exécuter sur un projet Supabase jetable, jamais sur la base de production.

## Ce que la CI actuelle prouve — et ne prouve pas

La CI observée sur le commit de la PR #12 exécute les tests Node, le type-check Deno et le build web. Le test Node actuel inspecte le texte du SQL et des Edge Functions : il confirme la présence des gardes AAL2 et l'ordre du contrôle avant l'appel service_role. Il ne lance pas PostgreSQL, n'évalue pas les ACL réellement appliquées et ne fabrique pas de JWT Supabase authentifiés.

La CI de la PR #22 vérifie le parcours UI au niveau automatisé et le build, mais ne remplace pas un enrôlement TOTP réel.

## Préconditions isolées

- Créer un projet Supabase de test séparé, avec région et paramètres compatibles.
- Restaurer le schéma CENTRAL BLUMP depuis les migrations versionnées; ne pas copier les données, utilisateurs, secrets ou invitations réels.
- Déployer les Edge Functions de test avec des clés de test uniquement.
- Créer des utilisateurs synthétiques distincts : non connecté, AAL1 sans membership, AAL1 OWNER actif, AAL2 sans membership, AAL2 OWNER actif, OWNER suspendu.
- Créer une invitation OWNER de test liée uniquement à l'adresse e-mail synthétique confirmée.
- Garder le fournisseur IA désactivé ou mocké; aucun appel payant ni donnée réelle.
- Ne pas exporter ni réutiliser de clé, JWT, QR code, secret TOTP ou invitation de production.

## Matrice d'acceptation

| Cas | Opération | Résultat attendu |
|---|---|---|
| T01 | Appeler chaque RPC sans JWT | Refus |
| T02 | Appeler chaque RPC avec JWT invalide/expiré | Refus |
| T03 | AAL1 sans membership OWNER | Refus |
| T04 | AAL1 avec membership OWNER active | Refus |
| T05 | AAL2 sans membership OWNER | Refus |
| T06 | AAL2 avec membership OWNER active | Autorisé uniquement pour ses ressources |
| T07 | AAL2 avec membership suspendue/révoquée | Refus |
| T08 | AAL2, conversation appartenant à un autre user | Refus |
| T09 | AAL2, agent inexistant/inactif | Refus |
| T10 | AAL1 appelle central-assistant | HTTP 403 OWNER_MFA_REQUIRED; aucun appel IA |
| T11 | AAL2 OWNER appelle central-assistant avec données valides | Réponse et persistance limitées à sa conversation |
| T12 | AAL1 appelle claim-owner-invite | HTTP 403; aucune mutation d'invitation |
| T13 | AAL2 + e-mail confirmé + invitation pending correspondante | Réclamation unique |
| T14 | Répéter la réclamation après succès | Refus; pas de deuxième adhésion |
| T15 | Invitation absente, expirée ou e-mail différent | Refus |
| T16 | Même request_id réémis | Pas de doublon de messages |
| T17 | JWT rafraîchi/retombé AAL1 après expiration | Refus jusqu'au nouveau challenge |
| T18 | AAL2 non-OWNER interroge le prompt | Refus |
| T19 | Contrôle direct des ACL après replay SQL | public/anon non exécutants; authenticated seulement avec garde interne |
| T20 | Contrôle du schéma après rollback/replay | Aucune différence hors des trois fonctions/ACL prévues |

## Contrôles SQL après application locale

1. Vérifier les signatures exactes et l'existence unique des trois RPC.
2. Comparer les définitions de fonctions avant/après et confirmer que seul le contrôle AAL2 et les ACL ciblées changent.
3. Inspecter `pg_proc.proacl` et tester les rôles `anon`, `authenticated` et `service_role`.
4. Vérifier `auth.jwt() ->> 'aal'` sous chaque JWT de test.
5. Vérifier les contraintes uniques `(conversation_id, request_id, role)` et le comportement de reprise idempotente.
6. Tester la propriété de conversation et l'état d'adhésion OWNER dans des transactions isolées.
7. Supprimer le projet jetable à la fin, après conservation des seuls résultats de test non sensibles.

## Recette MFA TOTP PR #22

- Compte synthétique AAL1 sans facteur : enrôlement TOTP, QR visible uniquement dans la session de test.
- Scanner le QR avec une application d'authentification de test, vérifier le code et constater le passage AAL2.
- Déconnexion/reconnexion : un facteur vérifié doit conduire au challenge, pas à une validation implicite.
- Code erroné/expiré : aucun passage AAL2.
- Facteur non vérifié existant : l'interface bloque prudemment le nouvel enrôlement.
- Après AAL2, vérifier que le bouton de réclamation appelle l'Edge Function; l'Edge Function doit encore refuser AAL1 indépendamment de l'UI.
- Vérifier que les secrets TOTP/QR ne sont pas écrits dans les journaux, base applicative ou télémétrie.
- Vérifier l'accessibilité du champ code, la gestion d'erreur, les petits écrans et le retour de session.

## Critères de sortie

- Tous les cas T01–T20 réussis.
- Recette TOTP réussie sur un compte synthétique.
- Aucune régression sur les sessions et écrans OWNER.
- Revue des diffs SQL, ACL, Edge Functions et interface par une seconde personne.
- Rapport de test sans jetons, secrets, QR codes ni données personnelles.
- Approbation OWNER explicite avant fusion des PR #12/#22, puis décision distincte avant tout déploiement.

## Blocage actuel connu

Au relevé de production en lecture seule du 9 décembre 2026, aucun membership OWNER actif n'était présent et une invitation OWNER était en attente. Ne pas réclamer l'invitation réelle ni enrôler un facteur sur le compte réel pendant cette recette. Préparer un compte et une invitation synthétiques dans le projet jetable.
