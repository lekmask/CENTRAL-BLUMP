# CENTRAL BLUMP — tests AAL2 sur base jetable

Les tests pgTAP de l'accès OWNER AAL2 sont exécutés automatiquement par GitHub Actions sur un runner éphémère, avec une base Supabase locale reconstruite depuis les migrations déjà présentes sur `main`.

Aucune connexion au projet Supabase hébergé n'est nécessaire. Le workflow ne lance ni `supabase link`, ni `supabase login`, ni commande distante. Il ne lit aucun secret de production et utilise uniquement des identités synthétiques créées dans la base jetable.

## Déclenchement

Le workflow s'exécute sur les pull requests qui modifient `supabase/**` ou son propre fichier de workflow. Il installe une version épinglée de Supabase CLI, démarre la stack uniquement sur le runner GitHub, rejoue les migrations locales, exécute pgTAP, puis arrête la stack même en cas d'échec.

## Couverture

- Les RPC protégées refusent les sessions sans identité, AAL1 et les comptes OWNER suspendus.
- AAL2 seul ne suffit pas sans membership OWNER actif.
- Un OWNER AAL2 actif accède uniquement à ses propres conversations.
- Les messages répétés avec le même `request_id` restent idempotents.
- Un OWNER ne peut pas écrire dans la conversation d'un autre utilisateur.
- Le rôle `anon` ne peut pas exécuter directement les RPC.

## Limites

Ce workflow est une validation CI isolée, pas une recette interactive. Il ne valide pas l'enrôlement TOTP dans un navigateur, les appels HTTP Edge Functions réels, les secrets BotFather, ni les comportements sur iOS/Android.

Aucune commande de test locale nécessitant Docker n'est requise pour contribuer à ce dépôt. Ne jamais connecter ce workflow à un projet hébergé ni y injecter des identifiants de production.
