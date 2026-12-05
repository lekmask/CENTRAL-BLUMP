# Mise en service des discussions IA CENTRAL BLUMP

## Déploiement

- Application prévue : `https://lekmask.github.io/CENTRAL-BLUMP/`
- Projet Supabase dédié : `mudinaanjnmzsnqeqfvo`
- URL Supabase : `https://mudinaanjnmzsnqeqfvo.supabase.co`
- La clé `sb_publishable_...` intégrée au client est une clé publique ; ne jamais la remplacer par une clé `service_role`.

Le workflow GitHub Pages construit et publie le front-end à chaque push sur `main`. Le projet Supabase et les tables de conversation sont indépendants de CASH ZONE.

## Première connexion OWNER

1. Ouvrir l’application sur le premier téléphone.
2. Dans **Discussion IA**, saisir l’adresse e-mail du propriétaire et ouvrir le lien reçu.
3. Appuyer sur **Demander l’activation OWNER**.
4. Dans Supabase > Authentication > Users, vérifier que l’adresse est confirmée et relever l’UUID du compte.
5. Dans SQL Editor, après vérification de l’identité, activer uniquement ce compte :

```sql
update blump_private.owner_memberships
set role = 'owner', status = 'active', updated_at = now()
where user_id = 'UUID_DU_COMPTE_VERIFIE'
  and status = 'invited';
```

Ne pas activer un compte dont l’identité n’a pas été vérifiée. Aucun utilisateur n’est promu automatiquement par le site.

Sur le deuxième téléphone, se connecter avec le même compte. Les conversations sont séparées par agent et récupérées depuis Supabase.

## Configuration du moteur IA

La fonction Edge `central-assistant` est déployée et vérifie le JWT. Elle reste volontairement indisponible tant que le moteur IA indépendant de CENTRAL BLUMP n’est pas configuré.

Dans Supabase > Edge Functions > Secrets, définir côté serveur :

- `AI_PROVIDER=groq` ou `openrouter`
- `AI_API_KEY` : clé privée du fournisseur
- `AI_MODEL` : modèle explicitement gratuit autorisé
- `AI_ZERO_SPEND_CONFIRMED=true` uniquement après vérification du mode sans dépense chez le fournisseur
- `CENTRAL_BLUMP_ALLOWED_ORIGINS=https://lekmask.github.io`

Pour Groq, seuls les modèles inscrits dans la liste blanche sont autorisés et le mode zéro dépense doit être confirmé. Pour OpenRouter, le nom du modèle doit se terminer par `:free`. Aucun secours payant n’est appelé.

Ne jamais placer `AI_API_KEY`, une clé `service_role`, un mot de passe ou un jeton dans le code Vite, dans GitHub public ou dans le navigateur.

## Vérifications de sécurité

- RLS active sur les conversations et les messages.
- Seuls les membres OWNER actifs peuvent lire les discussions CENTRAL BLUMP.
- Les messages sont ajoutés par RPC contrôlée ; les clients ne peuvent pas écrire directement dans les tables.
- Les actions sensibles exigent une validation explicite OWNER.
- Les bases CASH ZONE et CENTRAL BLUMP restent séparées.
