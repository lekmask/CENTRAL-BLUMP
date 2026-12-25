# CENTRAL BLOMP — Feuille de route de modernisation technologique

Date : 9 décembre 2026  
Statut : audit et plan préparés ; aucune dépendance mise à jour ; aucune connexion ni migration effectuée.

## 1. État de départ vérifié dans package.json

| Composant | Version déclarée |
|---|---:|
| React / React DOM | 18.3.1 |
| Vite | 6.0.5 |
| @vitejs/plugin-react | 4.3.4 |
| @supabase/supabase-js | ^2.57.0 |
| Node CI | 20 |

Dernières versions stables vérifiées le 9 décembre 2026 dans les sources officielles : React 19.3.0 (9 septembre), Vite 8.4.0 (26 novembre) et `@supabase/supabase-js` 2.120.0 (30 novembre). CASH ZONE déclare déjà Vite `^8.4.0`, React `^19.0.0`, plugin React `^6.3.0`, Supabase JS `^2.120.0` et Node `>=22.12.0`. La CI CASH ZONE est donc la référence interne de compatibilité la plus proche ; vérifier les versions résolues dans les lockfiles avant toute mise à niveau de CENTRAL BLOMP.
| Tests | `node --test` |

Le dépôt CASH ZONE utilise déjà une base plus récente (React 19, Vite 8, plugin React 6, Supabase JS 2.120 et Node >=22.12). Elle constitue une référence interne de compatibilité, pas une preuve que toutes les mises à niveau peuvent être copiées sans adaptation.

## 2. Cible proposée

- **Priorité immédiate : sortir Node 20 de la CI CENTRAL BLOMP**, car Node 20 est EOL depuis mars 2026. Node 26.14.0 est Active LTS depuis le 28 octobre 2026 ; Node 24.23.0 et 22.23.5 sont en Maintenance LTS. Node 20 est EOL depuis le 24 mars 2026. La PR #20 valide déjà Node 24 et 26 ; CASH ZONE valide Node 22, 24 et 26. Les binaires Linux Node 26 peuvent nécessiter `libatomic`.
- Après fusion et validation de la PR #20, fixer Node 26 comme runtime de référence CENTRAL BLOMP ; garder Node 24 dans la matrice de compatibilité. CASH ZONE conserve sa matrice 22/24/26.
- Évaluer React 19 et React DOM 19.
- Évaluer Vite 8.4.2 (patch publié le 8 décembre) et une version compatible de `@vitejs/plugin-react` ; le dépôt CASH ZONE déclare `^8.4.0`, ce qui ne prouve pas que le lockfile résout déjà 8.4.2.
- Évaluer une montée contrôlée de `@supabase/supabase-js` vers la ligne déjà utilisée par CASH ZONE.
- Conserver les dépendances épinglées et le lockfile déterministe.
- **Supabase CLI v3.5.0** : préparer une migration contrôlée des workflows avant toute montée de version. Depuis v3, les commandes DB ciblent la stack locale par défaut ; utiliser explicitement `--remote` pour une base hébergée et `--yes` pour les changements non interactifs. Vérifier les changements de configuration et les scripts avant activation. La CLI v3.5.0 retire le support local de PostgreSQL 14 ; ne pas changer le moteur ni les volumes existants sans plan de migration et sauvegarde testée. Les projets existants en `config.toml` peuvent le conserver ; `config.jsonc` est le format créé par `supabase init` depuis CLI v3.4.0.
- Ajouter des tests de rendu, navigation, authentification simulée, API et contrôle d'accès avant de changer les versions.

Ne pas mettre à jour React, Vite et Supabase en un seul changement. Faire une PR par famille de dépendances, comparer les bundles et exécuter tous les tests entre chaque étape.

## 3. Architecture à préserver

CENTRAL BLOMP reste le noyau d'orchestration et demeure indépendant de CASH ZONE. Supabase est le canal d'échange explicitement prévu ; aucune fusion de bases ni de dépôts. Les agents restent consultatifs jusqu'à attribution explicite de permissions et validation OWNER. Les actions irréversibles, accès aux secrets, paiements et déploiements restent soumis à approbation.

Technologies à évaluer, sans les ajouter d'office :

- **OpenTelemetry JS** : traces et métriques sont stables ; les logs JS sont encore en développement et l'instrumentation navigateur est expérimentale. Commencer par les fonctions serveur, avec échantillonnage et suppression des données personnelles.
- **MCP** : la spécification publiée la plus récente consultée est `2026-07-28`. Elle fait évoluer le cœur vers un protocole sans état et change le transport HTTP ; tester les clients/serveurs existants avant migration.
- **Cloudflare Workers / Agents SDK** : agents sur Durable Objects ; WebSockets, State, Scheduler et MCPClientManager sont stables, tandis que Streams et Sessions sont expérimentaux. Le plan Workers Free est limité à 100 000 requêtes/jour et 10 ms CPU par invocation ; le plan Paid démarre à 5 USD/mois. Ne pas basculer une orchestration durable sur le plan gratuit sans vérifier la facturation Durable Objects.
- **Vercel AI SDK 7.1.1** : 7.1 publié le 3 décembre et patch 7.1.1 publié le 4 décembre 2026 ; apporte steering, contrôle des appels d'outils concurrents, reprise de flux, code mode et agents durables avec OpenTelemetry. À tester dans un prototype isolé : aucune dépendance AI SDK n'est déclarée dans les deux package.json inspectés. L'AI SDK ne règle pas à lui seul les erreurs de liaison Git/Vercel observées.
- **pgvector** : uniquement si une recherche sémantique mesurée justifie son coût de maintenance.

Éviter d'installer simultanément plusieurs orchestrateurs ou plusieurs bases de mémoire.

## 4. RSI — périmètre à intégrer à l'interface économique

RSI reste une interface unifiée, pas une application indépendante à créer en doublon. Le périmètre confirmé comprend :

- Coca-Cola (KO) et historique de cours ;
- prix du pétrole brut ;
- cryptomonnaies ;
- portefeuille OKX, en lecture seule au premier jalon ;
- indicateurs RSI 7 / 14 / 21, historique et alertes ;
- orchestration et synthèse par CENTRAL BLOMP.

Dépendances à valider avant développement : fournisseurs de données autorisés, disponibilité et fréquence des cours, coûts et droits d'utilisation, authentification OKX à privilèges minimaux. Ne jamais exposer de clé API dans le navigateur. Ne pas activer d'ordre de trading ni de transfert d'actifs dans le premier jalon.

## 5. Ordre d'exécution proposé

1. Établir le build et les tests actuels comme référence.
2. Valider la matrice Node 24/26 déjà préparée dans la PR #20, sans modifier les dépendances.
3. Mettre à niveau Vite et son plugin dans une PR isolée.
4. Mettre à niveau React dans une PR isolée.
5. Mettre à niveau Supabase JS, puis tester auth et les fonctions Edge.
6. Auditer et adapter les workflows Supabase CLI v3 avant tout usage de commandes distantes ; valider sur une branche et un environnement de test.
7. Ajouter OpenTelemetry après définition des événements et règles de confidentialité.
8. Étudier MCP avec un test de compatibilité isolé.
9. Définir les contrats de données RSI et les sources de marché.
10. Ajouter les tableaux de bord et alertes RSI en lecture seule.
11. Vérifier la restauration, les contrôles d'accès, les coûts et les performances avant toute activation.

## 6. Portes de validation

- Build et tests CI verts sur chaque PR.
- Pas de secrets dans le frontend, les journaux ou les commits.
- Pas de migration Supabase avant comparaison des schémas et test de restauration.
- Pas d'activation d'agents ni de nouvelles permissions sans approbation OWNER.
- Pas de connexion OKX avec droit de trading ou de retrait.
- Pas de publication ou déploiement sans approbation explicite.

## 7. Limites de cet audit

Cette feuille de route ne modifie aucun fichier applicatif, aucune dépendance, aucun schéma, aucun compte fournisseur, aucune permission, aucun secret et aucun déploiement. Elle sert de plan de travail vérifiable pour les PR techniques ultérieures.


## 8. Sources officielles vérifiées le 9 décembre 2026

- React 19.3 : https://react.dev/versions et https://react.dev/blog
- Vite 8.4.2 : https://github.com/vitejs/vite/releases et https://vite.dev/releases
- Node.js 26.14.0 Active LTS, Node.js 24 et 22 Maintenance LTS, Node.js 20 EOL le 24 mars 2026 : https://nodejs.org/en/about/previous-releases/ et https://nodejs.org/en/about/eol
- Supabase CLI v3 breaking changes (4 novembre) et migration : https://supabase.com/changelog/supabase-cli-v3 et https://supabase.com/docs/guides/local-development/cli/migrating-to-v3
- Supabase CLI v3.5.0 : https://github.com/supabase/cli/releases
- Supabase JS 2.120.0 : https://github.com/supabase/supabase-js/releases
- MCP 2026-07-28 : https://blog.modelcontextprotocol.io/posts/2026-07-28/
- OpenTelemetry JS : https://opentelemetry.io/docs/languages/js/
- Cloudflare Agents runtime : https://developers.cloudflare.com/agents/runtime/
- Cloudflare Workers limits and pricing : https://developers.cloudflare.com/workers/platform/limits/ et https://developers.cloudflare.com/workers/platform/pricing/
- Vercel AI SDK 7.1.1 : https://vercel.com/blog/ai-sdk-7-1 et https://github.com/vercel/ai/releases

## 9. Veille complémentaire — 9 décembre 2026

### Cloudflare Agents SDK 0.35.1 (8 décembre)

- La version 0.35.1 annonce le support de Pi 1.8 et OpenCode 2.4.
- Garde-fou de migration : le premier démarrage d'un Durable Object sur Pi 1.8 migre le format de stockage de session ; le retour à Agents SDK 0.34 n'est ensuite plus possible pour ces objets. Cette montée doit donc être traitée comme une migration de données, avec sauvegarde, test de restauration et stratégie de non-retour validée.
- Aucun package Agents SDK n'est déclaré dans les package.json CENTRAL BLUMP ou CASH ZONE inspectés. Statut : À SURVEILLER / sandbox uniquement ; ne pas installer ni activer dans le runtime existant.
- Le changelog du 8 décembre indique aussi que les souscriptions Workers Paid/R2 peuvent être initiées depuis CLI/MCP avec confirmation explicite ; ce n'est pas une raison pour souscrire. Toute dépense reste soumise à accord OWNER.
- Source officielle : https://developers.cloudflare.com/changelog/product/agents/

### État d'adoption réel

- React 19.3, Vite 8.4 et Supabase JS 2.120.0 sont des références de versions ; CENTRAL BLUMP ne les a pas encore adoptés dans son package.json.
- CASH ZONE a un stack plus récent, mais cela ne remplace pas une vérification des versions réellement résolues dans son lockfile.
- Vercel AI SDK 7.1.1 demeure une piste de prototype : aucun package AI SDK n'est déclaré dans les deux dépôts inspectés.
- MCP 2026-07-28 est la spécification actuelle à évaluer ; aucun serveur MCP métier de CENTRAL BLOMP n'est démontré en production.

Ne pas transformer cette veille en installation automatique : aucune dépendance, ressource Cloudflare, souscription, migration ou configuration n'a été modifiée.