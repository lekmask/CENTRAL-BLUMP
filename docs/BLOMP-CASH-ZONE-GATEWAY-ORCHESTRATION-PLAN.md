# BLOMP ↔ CASH ZONE — passerelle, stockage réel et orchestration

**Statut :** spécification de préparation — non déployée  
**Date :** 6 décembre 2026  
**Dépôt de référence :** `lekmask/CENTRAL-BLUMP`, branche `main`  
**Projet applicatif :** BLOMP (le dépôt conserve son nom historique)  
**Projets Supabase :** `central-blump` et `cash-zone`, indépendants

## 0. Décisions non négociables

1. BLOMP conserve son architecture originale : OWNER, IA centrale, Supabase BLOMP, API serveur, interface React, stockage Blomp multi-comptes, mémoire, agents et assistant de liaison.
2. CASH ZONE reste un produit indépendant. Ses profils, portefeuilles, transactions, missions, revenus, identités, agents métier et sa base Supabase ne sont ni déplacés ni fusionnés.
3. Supabase est le seul canal d'échange inter-systèmes. Aucun agent CASH ZONE, utilisateur ou navigateur n'accède directement à Blomp.
4. Blomp ne devient jamais un hôte d'agents CASH ZONE et ne porte aucune logique métier de CASH ZONE.
5. Les secrets fournisseur et les clés privées restent côté serveur. Aucun secret n'est inscrit dans Git, le navigateur, les journaux ou les conversations.
6. Aucun abonnement, achat, dépassement payant ou fournisseur payant sans autorisation OWNER explicite. L'architecture doit pouvoir fonctionner en mode zéro dépense.
7. Les suppressions physiques, écritures métier, changements de routes de stockage et actions sensibles exigent une approbation OWNER traçable.
8. Aucun changement de production, migration distante, déploiement, merge ou suppression n'est inclus dans cette spécification.

## 1. État de départ constaté

### BLOMP / dépôt CENTRAL-BLUMP

- Dépôt GitHub public, branche principale `main`.
- Supabase dédié `central-blump`, région `eu-west-3`, projet actif.
- Schéma privé `blump_private` avec notamment `storage_accounts`, `storage_routes`, `file_objects`, `agents`, `agent_assistants`, `ai_memories`, `tasks`, `owner_approvals`, `audit_events`, `integration_messages`, `backup_jobs` et `transfer_jobs`.
- Edge Functions observées actives : `blomp-storage-manager`, `central-assistant`, `claim-owner-invite`.
- Le code de `blomp-storage-manager` utilise l'API S3 compatible, endpoint `https://storage.blomp.com`, région `us-east-1`, chiffrement applicatif AES-256-GCM et références de secrets Vault.
- Les tables de stockage et d'intégration existent, mais le relevé précédent ne montrait aucun compte de stockage enregistré ni message inter-projets.
- L'interface de stockage prévoit la connexion OWNER et MFA AAL2.
- Le serveur local `apps/api/src/server.mjs` est un squelette et annonce les intégrations Supabase/Blomp désactivées. Ne pas le présenter comme passerelle opérationnelle.

### CASH ZONE

- Dépôt GitHub distinct, branche `main`.
- Supabase dédié `cash-zone`, région `eu-west-3`, projet actif.
- Les tables métier comportent des données réelles : profils, wallets, transactions, journaux et paramètres. Elles doivent rester intactes.
- Le système possède déjà ses propres agents, assistants, contremaître, permissions et plusieurs fonctions serveur.
- Le dépôt comporte déjà `blomp-account-manager`, `memory-cloud`, `ai-memory` et un ensemble de tables `memory_storage_*`.
- La documentation CASH ZONE précise que les comptes et identifiants Blomp ne sont pas encore enregistrés/validés dans le parcours décrit et que les écritures restent verrouillées jusqu'à recette.
- Les structures de stockage CASH ZONE sont un héritage à maintenir pendant la transition ; ne pas les supprimer ou les contourner sans migration testée.

### Comptes Blomp déjà nommés dans les décisions antérieures

- **Blomp IA** : compte logique prévu pour les mémoires et contenus IA.
- **Blomp Sauvegardes** : compte logique prévu pour les sauvegardes et restaurations.
- L'objectif validé est de pouvoir ajouter autant de comptes que nécessaire, sans plafond logiciel arbitraire.
- Ces noms sont des rôles/étiquettes de comptes prévus, pas la preuve que les comptes fournisseurs sont créés, connectés ou testés.
- Aucun mot de passe, Access Key ID ou Secret Access Key n'est reproduit dans ce document. L'inventaire des secrets doit se faire uniquement par présence/absence et référence opaque, jamais par affichage de valeur.

## 2. Architecture cible de la passerelle

```text
CASH ZONE (produit indépendant)
  Contremaître / agents métier
          |
          | demande autorisée, signée côté serveur
          v
Supabase CASH ZONE
  journal de demande + état local
          |
          | HTTPS entre fonctions Supabase uniquement
          | signature Ed25519, timestamp, nonce, idempotency key
          v
Supabase BLOMP
  Edge Function integration-gateway
  blump_private.integration_messages
          |
          v
IA centrale BLOMP
  orchestrateur -> agent liaison -> agent spécialiste
          |
          v
résultat signé -> Supabase CASH ZONE -> contremaître CASH ZONE
```

Le navigateur et Telegram ne communiquent jamais avec le fournisseur de stockage. La passerelle ne transmet pas les soldes, données personnelles, transactions ou secrets CASH ZONE à BLOMP.

### 2.1 Protocole de message versionné

Chaque message doit contenir au minimum :

- `schema_version` : version du contrat, par exemple `1`.
- `message_id` : UUID unique.
- `idempotency_key` : clé unique conservée lors des tentatives.
- `source_system` et `destination_system` : valeurs fixes autorisées.
- `message_type` : liste blanche, jamais une commande arbitraire.
- `created_at`, `expires_at`, `correlation_id`.
- `requested_capability` : capacité demandée, vérifiée côté BLOMP.
- `payload` : données minimales, schéma strict et taille plafonnée.
- `signature_kid`, timestamp signé et signature Ed25519.

Réponse : `message_id`, `correlation_id`, `status`, résultat filtré, code d'erreur stable, horodatage et signature.

### 2.2 Authentification et anti-rejeu

- Préférer une signature asymétrique Ed25519 : CASH ZONE signe avec une clé privée serveur ; BLOMP ne conserve que la clé publique autorisée. La clé privée BLOMP de réponse reste côté serveur BLOMP.
- Les clés sont des secrets Edge Function, jamais des variables frontend. Rotation avec `kid`, période de chevauchement et révocation.
- Vérifier signature, origine logique, audience, timestamp, expiration, nonce non réutilisé, idempotency key et taille avant toute écriture.
- Rejeter par défaut les messages inconnus, expirés, mal signés, hors portée ou sans capacité autorisée.
- Ne pas partager les clés `service_role`, les JWT secrets Supabase ni les sessions utilisateur entre les deux projets.
- Les appels inter-projets ne doivent pas contourner les contrôles OWNER/AAL2 pour les actions qui les exigent.
- Les actions sensibles passent en `waiting_approval` et nécessitent une approbation OWNER vérifiable.

### 2.3 Types de messages autorisés au démarrage

Liste initiale en lecture seule :

- `storage.inventory.request` : demander le statut et les capacités, sans secret.
- `storage.health.request` : demander un état de santé non sensible.
- `backup.status.request` : lire l'état d'une sauvegarde.
- `agent.task.request` : demander une analyse/documentation à un agent BLOMP.
- `agent.task.result` : retourner le résultat filtré.
- `audit.report.request` et `audit.report.result`.

Types interdits par défaut : suppression, déplacement destructif, écriture de portefeuille, retrait, paiement, modification d'utilisateur, changement de permission, export de données personnelles, ou toute commande SQL/commande shell arbitraire.

### 2.4 Persistance et reprise

- BLOMP utilise la table privée existante `blump_private.integration_messages` comme journal/inbox, après validation de son contrat réel et de ses contraintes.
- CASH ZONE conserve une trace locale de corrélation dans son système d'administration/agent. Toute nouvelle table ou migration doit être ajoutée dans une PR distincte, jamais appliquée directement en production.
- Statuts : reçu, validé, en traitement, terminé, rejeté, échoué, expiré.
- Le traitement est idempotent : une demande déjà terminée renvoie le résultat connu et ne relance pas l'action.
- Retry exponentiel borné, délai maximum, file d'échec et procédure de reprise OWNER.
- Les journaux ne contiennent ni payload sensible complet, ni clé, ni token ; ils conservent les IDs, capacités, états et codes d'erreur.

## 3. Frontière de responsabilité et stockage

### BLOMP est propriétaire logique de

- Comptes fournisseurs de stockage et références Vault.
- Index global des objets, métadonnées, checksums et versions.
- Routes des espaces logiques : `IA_MEMORY`, `BACKUP`, `DEVELOPMENT`, `AGENTS_IA`, `OWNER`, `DATA_ARCHIVES`.
- Adaptateurs S3 et transferts, sauvegardes, restauration et audit de stockage.
- Mémoires et fichiers appartenant à BLOMP et à ses agents.

### CASH ZONE reste propriétaire de

- Authentification des utilisateurs CASH ZONE, profils et comptes Telegram.
- Wallets, transactions, récompenses, missions, revenus, retraits et conformité.
- Contremaître et agents métier CASH ZONE.
- Décisions de produit, données utilisateur et règles financières.

### Transition sans rupture

1. Ne pas supprimer `blomp-account-manager`, `memory-cloud`, `ai-memory` ou les tables `memory_storage_*` de CASH ZONE.
2. Cartographier leurs usages et références de secrets sans révéler les valeurs.
3. Faire de BLOMP le point de gestion futur des nouveaux comptes de stockage, après recette et accord.
4. Pendant la coexistence, aucune double écriture automatique : un compte/objet doit avoir un propriétaire et une route clairement identifiés.
5. Préparer une migration réversible en environnement isolé ; conserver les IDs et métadonnées d'origine.
6. Ne basculer aucune route avant test complet de lecture, écriture, intégrité, restauration et retour arrière.
7. Ne supprimer l'ancien gestionnaire CASH ZONE qu'après une décision OWNER distincte, preuve de migration et période de stabilité.

## 4. Recette réelle Blomp — comptes prévus

Comptes logiques à retrouver/configurer dans l'interface sécurisée :

| Étiquette | Usage | Statut |
|---|---|---|
| Blomp IA | `IA_MEMORY`, données IA autorisées | À vérifier |
| Blomp Sauvegardes | `BACKUP`, archives de restauration | À vérifier |
| Comptes supplémentaires | capacité additionnelle / autres espaces | Ajout ultérieur OWNER |

### 4.1 Conditions préalables

- Compte fournisseur Blomp accessible et autorisé à utiliser l'API S3.
- Bucket existant par compte.
- Access Key ID et Secret Access Key fournis par le fournisseur.
- Secret de chiffrement applicatif AES-256-GCM créé côté serveur et stocké dans Supabase Vault.
- Confirmation du quota, du coût, des limites d'API et des conditions du compte. Aucun abonnement payant sans accord OWNER.
- Aucun secret envoyé dans GitHub, une issue, une PR, un fichier de documentation ou une conversation.

### 4.2 Test de connexion sans écriture métier

1. Vérifier la configuration endpoint/région et l'authentification S3.
2. Effectuer un `HeadBucket` sur le bucket prévu.
3. Lire uniquement les métadonnées autorisées et vérifier les permissions minimales.
4. Créer un objet témoin aléatoire non sensible dans un préfixe de recette dédié.
5. Chiffrer avant transfert en AES-256-GCM.
6. Relire le témoin via l'Edge Function, déchiffrer côté serveur et comparer SHA-256.
7. Vérifier que le fichier chiffré ne contient pas le texte source.
8. Vérifier que le navigateur ne reçoit jamais les clés ni la clé de chiffrement.
9. Supprimer uniquement l'objet témoin créé par le test, après approbation explicite du scénario de nettoyage.
10. Enregistrer résultat, latence, taille, version du test et codes d'erreur sans secret.

### 4.3 Test de restauration et multi-comptes

- Vérifier la restauration d'un objet témoin depuis une sauvegarde.
- Tester l'interruption réseau et la reprise bornée.
- Tester un compte indisponible : aucune écriture ne doit être dirigée vers un compte non vérifié.
- Tester deux comptes indépendants, puis la distribution entre comptes sans prétendre fusionner leurs quotas.
- Tester les routes principales et secondaires avec verrouillage des écritures après tout changement de route.
- Vérifier qu'une désactivation de compte n'efface ni objet ni référence.
- La suppression physique de données réelles reste hors recette initiale.

### 4.4 Critères de réussite

- Connexion S3 vérifiée.
- Upload/download chiffré aller-retour réussi.
- SHA-256 identique.
- Restauration vérifiée.
- Pas de secret dans les réponses, logs, frontend ou dépôt.
- Journaux d'audit présents.
- Écritures métier toujours verrouillées par défaut.
- Aucun coût imprévu ni abonnement souscrit.

## 5. Orchestration multi-agents BLOMP

### 5.1 Cycle de mission

1. OWNER ou passerelle autorisée crée une tâche.
2. IA centrale vérifie la portée, la sensibilité et les permissions.
3. Orchestrateur choisit un agent spécialisé.
4. Agent et assistant personnel produisent un résultat structuré.
5. Agent auditeur indépendant vérifie les preuves et les critères.
6. Superviseur valide, rejette ou renvoie pour correction.
7. Les actions sensibles restent en attente d'approbation OWNER.
8. Le résultat filtré est enregistré et, si la tâche vient de CASH ZONE, retourné via la passerelle.

### 5.2 Contrat d'agent

Chaque agent doit avoir :

- Un identifiant stable, un rôle et une description de capacité.
- Un assistant lié, avec séparation claire des conversations.
- Des permissions minimales explicites.
- Des limites de temps, taille, coût et nombre de tentatives.
- Un schéma d'entrée/sortie versionné.
- Un état : planifié, actif, suspendu, erreur.
- Une mémoire privée facultative, soumise aux permissions.
- Un journal d'exécution et une trace de validation.
- Un mécanisme de pause/révocation immédiat.

### 5.3 Agents de départ

- IA centrale / directeur : orchestration globale.
- Agent liaison CASH ZONE : seul agent habilité à échanger via Supabase.
- Agent stockage : comptes, capacité, santé, transferts autorisés.
- Agent fichiers : index et métadonnées.
- Agent mémoire : mémoire privée des agents et assistants.
- Agent sauvegardes : planification, intégrité et restauration.
- Agent sécurité/audit : contrôle indépendant, jamais auto-validation de sa propre action.

Chaque agent métier peut utiliser son assistant propre. Les assistants ne reçoivent pas de permissions supplémentaires par rapport à leur agent parent.

### 5.4 Garde-fous d'exécution

- Pas de shell arbitraire, SQL arbitraire, URL arbitraire ou commande libre provenant d'un message.
- Allowlist de capacités et de destinations.
- Lease/lock de tâche pour empêcher les doubles exécutions.
- Timeout, retry borné, dead-letter et annulation.
- Idempotence pour toute opération réessayable.
- Séparation stricte entre lecture, écriture réversible et écriture destructive.
- Approbation OWNER pour toute action sensible.
- Audit indépendant et conservation des preuves.
- Politique zéro dépense : aucun modèle/API payant ou service payant sans autorisation et budget explicites.
- Si le fournisseur IA n'est pas configuré, le système reste en mode règles déterministes et signale clairement l'absence de moteur IA.

## 6. Tableau de bord OWNER — données réelles uniquement

Le tableau de bord doit afficher :

- État des fonctions et dernière vérification.
- Nombre de comptes fournisseur configurés, testés et désactivés.
- Capacité connue et date de dernière mesure.
- Routes logiques et statut de verrouillage des écritures.
- Tâches par agent, durée, résultat, erreurs et approbations en attente.
- Santé de la passerelle, messages en attente/échoués/expirés.
- Dernière sauvegarde et dernier test de restauration.
- Incidents de sécurité et journaux d'audit.
- Budget/coûts seulement si données fiables disponibles.

Chaque valeur doit porter un état explicite : `LIVE`, `DERIVED`, `UNKNOWN`, `STALE` ou `DEMO`. Ne jamais remplacer une donnée inconnue par zéro. Ne jamais présenter une maquette comme connectée à la production.

## 7. Sécurité à traiter avant toute activation

Les advisors Supabase du relevé de décembre ont signalé des fonctions SECURITY DEFINER exécutables par le rôle authenticated et des tables RLS sans policy. Ces alertes doivent être analysées une par une : les tables du schéma privé sans policy peuvent être volontairement inaccessibles aux clients et ne doivent pas recevoir une policy générique.

Dépendances de revue existantes dans le dépôt BLOMP :

- PR #11 : fermeture par défaut de l'audit stockage et des écritures de métadonnées.
- PR #12 : exigence AAL2 pour l'accès à l'assistant BLOMP.
- PR #8 : socle runtime des agents.
- PR #10 : garde-fous d'approbation et d'état de la file.

Ces PR restent indépendantes, en brouillon ou selon leur état GitHub courant. La présente spécification ne les fusionne pas et ne les remplace pas.

## 8. Plan de livraison en lots

### Lot A — conception (ce document)

- Contrat inter-systèmes, responsabilités, états, permissions, tests et critères de réussite.
- Aucun changement de base ni de code de production.

### Lot B — passerelle en environnement isolé

- Implémenter l'Edge Function d'entrée BLOMP et le client serveur CASH ZONE dans des branches/PR séparées.
- Tests de signature, expiration, anti-rejeu, idempotence, taille, liste blanche et erreurs.
- Utiliser des données fictives et des clés de test éphémères.
- Ne pas activer la route de production.

### Lot C — test fournisseur Blomp

- Configurer le premier compte via l'interface sécurisée.
- Tester `HeadBucket`, upload/download, chiffrement, SHA-256 et restauration sur objets témoins.
- Tester ensuite le deuxième compte logique.
- Aucune migration de données CASH ZONE.

### Lot D — runtime d'orchestration

- Définir les tâches, leases, agents, assistants, limites et états.
- Activer un premier agent non destructif (audit/diagnostic en lecture seule).
- Ajouter le contrôle croisé et le superviseur.
- Démontrer le cycle complet avec tâches fictives.

### Lot E — intégration contrôlée CASH ZONE

- Scénario de bout en bout en lecture seule : CASH ZONE demande un inventaire ; BLOMP répond avec capacités et statuts ; CASH ZONE enregistre le rapport.
- Tests de perte réseau, message dupliqué, signature invalide, agent indisponible, expiration et reprise.
- Aucun accès aux wallets, transactions ou données personnelles.

### Lot F — activation progressive

- Soumettre les résultats à OWNER.
- Activer uniquement les capacités explicitement approuvées.
- Garder la possibilité de désactiver la passerelle et revenir au comportement précédent.
- Toute migration des fonctions Blomp historiques de CASH ZONE fait l'objet d'un plan et d'une PR séparés.

## 9. Conditions de blocage connues

- Aucun compte Blomp réel n'est prouvé configuré/testé dans BLOMP. Les étiquettes « Blomp IA » et « Blomp Sauvegardes » sont connues, mais pas les accès fournisseurs.
- Les secrets Supabase/Vault ne sont pas inspectables via les connecteurs disponibles dans cet audit ; aucune conclusion ne doit être tirée sur leur valeur ou leur présence à partir d'une valeur non visible.
- L'API locale BLOMP reste un squelette ; les fonctions Edge et l'interface OWNER constituent les points de départ réels à examiner.
- Les PR de sécurité/runtime existantes doivent être revues avant de s'appuyer sur leurs comportements.
- Aucun test de stockage aller-retour, aucune restauration réelle et aucune communication inter-projets de bout en bout n'ont été démontrés.

## 10. Checklist de recette

- [ ] Contrat de messages revu.
- [ ] Signature Ed25519 et rotation testées.
- [ ] Anti-rejeu et idempotence testés.
- [ ] Journal des deux côtés vérifié.
- [ ] Aucun secret/PII métier transmis.
- [ ] Agent de liaison seul autorisé.
- [ ] Approbation OWNER testée.
- [ ] Compte Blomp IA connecté et vérifié.
- [ ] Compte Blomp Sauvegardes connecté et vérifié.
- [ ] Upload/download chiffré réussi.
- [ ] SHA-256 identique.
- [ ] Restauration réelle réussie.
- [ ] Deux comptes indépendants testés.
- [ ] Cycle orchestration + audit croisé réussi.
- [ ] Scénario CASH ZONE → BLOMP → CASH ZONE réussi en lecture seule.
- [ ] Retour arrière documenté et testé.
- [ ] Autorisation OWNER distincte obtenue avant activation production.

**État final :** cette spécification prépare le travail sans modifier les bases Supabase, les comptes fournisseur, les fonctions déployées, les dépôts historiques ni les données CASH ZONE.
