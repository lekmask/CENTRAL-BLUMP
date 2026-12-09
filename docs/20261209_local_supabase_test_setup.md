# CENTRAL BLUMP — exécuter les tests Supabase localement

Cette procédure utilise le moteur Supabase local et des utilisateurs synthétiques. Elle ne nécessite pas de projet Supabase hébergé et ne doit pas être liée à CASH ZONE ni au projet CENTRAL BLUMP actif.

## Prérequis

- Terminal dans le dépôt CENTRAL-BLUMP.
- Node.js compatible avec le dépôt.
- Docker Desktop, Podman ou un runtime compatible Docker API en fonctionnement.
- Environ 7 Go de RAM recommandés pour démarrer toute la stack Supabase locale.
- Connexion Internet uniquement pour récupérer le CLI et les images de conteneurs.

Sur iPhone, ouvrir le dépôt dans GitHub Codespaces, puis ouvrir le terminal Codespaces. Le terminal doit être dans le dossier racine du dépôt.

## Commandes

Exécuter une commande à la fois :

```bash
npx supabase@3.4.0 --version
npx supabase@3.4.0 init
npx supabase@3.4.0 start
npx supabase@3.4.0 db reset
npx supabase@3.4.0 test db
npx supabase@3.4.0 stop
```

Le dépôt contient les migrations versionnées, y compris le garde-fou AAL2 proposé, ainsi que le test pgTAP `supabase/tests/database/aal2_assistant_rpc.test.sql`.

## Barrières de sécurité impératives

- Ne pas exécuter `supabase link`.
- Ne pas exécuter `supabase login` pour cette recette.
- Ne pas ajouter de `--remote`, de `--project-ref` ou d'URL de base distante.
- Ne pas renseigner de clé Supabase hébergée, service_role, JWT de production ou secret TOTP réel.
- Ne pas copier de données, comptes, invitations ou secrets de production.
- Ne pas utiliser les références de projets CASH ZONE ou CENTRAL BLUMP actifs.
- `supabase db reset` détruit et reconstruit uniquement la base locale de ce dépôt; vérifier que la sortie CLI indique la cible locale avant de continuer.

Depuis Supabase CLI v3, les commandes de base de données ciblent le local par défaut. L'ajout explicite de `--remote` changerait la cible et est interdit pour cette recette.

## Résultat attendu

Le test pgTAP doit démontrer :
- les RPC protégées refusent AAL1, même pour un OWNER actif ;
- AAL2 sans membership OWNER est refusé ;
- AAL2 + membership OWNER actif autorise uniquement les ressources de cet utilisateur ;
- un OWNER ne peut pas écrire dans la conversation d'un autre utilisateur ;
- une répétition du même request_id ne crée pas de doublons ;
- le rôle anon ne peut pas exécuter directement les RPC protégées.

La recette ne couvre pas encore l'appel HTTP réel des Edge Functions ni l'enrôlement TOTP dans un navigateur. Ceux-ci restent une étape séparée.

## En cas d'échec

Conserver le texte complet de la première erreur et le nom de l'étape. Ne pas remplacer les migrations, supprimer des données hébergées, lier le projet à un environnement distant ou contourner un test qui échoue.
