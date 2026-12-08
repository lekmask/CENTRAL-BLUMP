# Audit SQL — CENTRAL BLOMP et CASH ZONE

Date : 2026-12-08
Mode : lecture seule
Périmètre : privilèges de schéma et fonctions SECURITY DEFINER ciblées

## CENTRAL BLOMP
- Le schéma `blump_private` n'accorde pas USAGE à `anon` ni à `authenticated` dans le contrôle effectué.
- Les fonctions SECURITY DEFINER de `blump_private` contrôlées ne sont pas exécutables par `anon` ou `authenticated`.
- Les fonctions SECURITY DEFINER exposées dans `public` et exécutables par `authenticated` sont : `append_blump_assistant_messages`, `get_blump_agent_prompt`, `get_or_create_blump_assistant_conversation`, `is_blump_owner`, `request_blump_owner_access`.
- Les définitions consultées vérifient l'identité via `auth.uid()` et/ou `public.is_blump_owner()` avant les opérations OWNER. Cela ne remplace pas les tests d'intégration négatifs.
- Le registre consulté précédemment indiquait zéro adhésion OWNER active. Les fonctionnalités OWNER risquent donc de rester indisponibles jusqu'à une procédure d'invitation/validation OWNER vérifiée.
- Le dépôt présente un décalage documentaire : le README décrit encore le projet Supabase comme devant être créé, alors qu'un projet CENTRAL BLOMP existe déjà. À réconcilier dans la documentation, sans révéler d'identifiants sensibles.

## CASH ZONE
- Le schéma de sauvegarde `cashzone_backup_20261204_01` n'accorde pas USAGE à `anon` ni à `authenticated` dans le contrôle effectué. Les tables sauvegardées ne sont donc pas directement exposées via l'accès de schéma standard vérifié. Ne pas activer RLS ou modifier ce schéma sans audit de restauration dédié.
- Les fonctions SECURITY DEFINER exécutables par `authenticated` sont nombreuses. L'octroi EXECUTE seul ne démontre pas une faille : plusieurs fonctions vérifient ensuite `is_owner()`, `is_privileged()`, `is_owner_aal2()` ou l'identité de session. Chaque fonction sensible doit être testée avec un utilisateur ordinaire, un OWNER et une session insuffisante.
- Les fonctions de gestion OWNER examinées (`configure_wheel`, `owner_adjust_wallet`, `owner_delete_gift_card`, `owner_delete_mission`, `owner_review_withdrawal`, `owner_save_mission`, `owner_set_user_role`) contiennent un contrôle `is_owner()` dans leur corps. Prévoir des tests d'accès refusé et de journalisation.
- `set_user_jurisdiction` exige `is_privileged()`. Vérifier que cette fonction ne permet jamais à un utilisateur standard de modifier son propre pays.
- `simulate_poker_deposit` est exécutable par un utilisateur authentifié et crédite le portefeuille POKER avec des transactions explicitement marquées `simulation=true` et `payment_processed=false`. Ce mécanisme doit rester strictement démonstratif et être séparé de tout dépôt réel, retrait ou solde monétaire. Vérifier les écrans, APIs et conversions qui pourraient interpréter ce solde comme de l'argent réel.
- `request_withdrawal` contrôle la juridiction, le statut de revue juridique, l'âge et le KYC avant de débiter le portefeuille REWARD. Il faut tester les cas refusés et confirmer que la configuration juridique bloque effectivement les retraits en France tant que la revue n'est pas validée.

## Priorités de tests
1. Authentification absente, invalide et session OWNER AAL2 absente.
2. Appel de chaque fonction OWNER par un utilisateur standard.
3. Tentative d'auto-attribution de rôle ou de modification de juridiction.
4. Cloisonnement des portefeuilles FREE, POKER et REWARD.
5. Preuve que les soldes de démonstration POKER ne déclenchent jamais un paiement, retrait ou conversion réelle.
6. Retrait bloqué si la revue juridique, l'âge ou le KYC requis ne sont pas validés.
7. Accès au schéma de sauvegarde refusé aux rôles publics.

## Limites et garde-fous
- Audit exécuté en lecture seule ; aucune donnée, permission, fonction, politique RLS ou migration n'a été modifiée.
- Aucun secret, solde, profil utilisateur ou contenu de portefeuille n'a été lu.
- Les constats décrivent les privilèges et définitions SQL au moment de la vérification ; ils ne constituent pas une certification juridique ni un test d'intrusion complet.
- Toute correction de base exige un script de migration revu, sauvegarde vérifiée et autorisation OWNER spécifique.
