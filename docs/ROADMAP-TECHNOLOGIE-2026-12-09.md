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
| Tests | `node --test` |

Le dépôt CASH ZONE utilise déjà une base plus récente (React 19, Vite 8, plugin React 6, Supabase JS 2.120 et Node >=22.12). Elle constitue une référence interne de compatibilité, pas une preuve que toutes les mises à niveau peuvent être copiées sans adaptation.

## 2. Cible proposée

- Aligner le runtime CI et développement sur Node 22.12+.
- Évaluer React 19 et React DOM 19.
- Évaluer Vite 8 et une version compatible de `@vitejs/plugin-react`.
- Évaluer une montée contrôlée de `@supabase/supabase-js` vers la ligne déjà utilisée par CASH ZONE.
- Conserver les dépendances épinglées et le lockfile déterministe.
- Ajouter des tests de rendu, navigation, authentification simulée, API et contrôle d'accès avant de changer les versions.

Ne pas mettre à jour React, Vite et Supabase en un seul changement. Faire une PR par famille de dépendances, comparer les bundles et exécuter tous les tests entre chaque étape.

## 3. Architecture à préserver

CENTRAL BLOMP reste le noyau d'orchestration et demeure indépendant de CASH ZONE. Supabase est le canal d'échange explicitement prévu ; aucune fusion de bases ni de dépôts. Les agents restent consultatifs jusqu'à attribution explicite de permissions et validation OWNER. Les actions irréversibles, accès aux secrets, paiements et déploiements restent soumis à approbation.

Technologies à évaluer, sans les ajouter d'office :

- OpenTelemetry pour traces et métriques des API et agents.
- MCP pour l'interopérabilité des outils, après vérification de la version de protocole et de la compatibilité des clients.
- Cloudflare Workers / Agents SDK uniquement pour les tâches persistantes ou temps réel qui justifient un runtime séparé.
- Vercel AI SDK pour une couche de modèle unifiée si le projet retient Vercel comme runtime IA.
- pgvector uniquement si une recherche sémantique mesurée justifie son coût de maintenance.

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
2. Ajouter Node 22 à la CI sans modifier les dépendances.
3. Mettre à niveau Vite et son plugin dans une PR isolée.
4. Mettre à niveau React dans une PR isolée.
5. Mettre à niveau Supabase JS, puis tester auth et les fonctions Edge.
6. Ajouter OpenTelemetry après définition des événements et règles de confidentialité.
7. Étudier MCP avec un test de compatibilité isolé.
8. Définir les contrats de données RSI et les sources de marché.
9. Ajouter les tableaux de bord et alertes RSI en lecture seule.
10. Vérifier la restauration, les contrôles d'accès, les coûts et les performances avant toute activation.

## 6. Portes de validation

- Build et tests CI verts sur chaque PR.
- Pas de secrets dans le frontend, les journaux ou les commits.
- Pas de migration Supabase avant comparaison des schémas et test de restauration.
- Pas d'activation d'agents ni de nouvelles permissions sans approbation OWNER.
- Pas de connexion OKX avec droit de trading ou de retrait.
- Pas de publication ou déploiement sans approbation explicite.

## 7. Limites de cet audit

Cette feuille de route ne modifie aucun fichier applicatif, aucune dépendance, aucun schéma, aucun compte fournisseur, aucune permission, aucun secret et aucun déploiement. Elle sert de plan de travail vérifiable pour les PR techniques ultérieures.
