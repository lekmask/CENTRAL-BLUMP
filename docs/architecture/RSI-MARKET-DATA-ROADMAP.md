# RSI — architecture des données de marché

Mise à jour : 9 décembre 2026  
Statut : spécification de préparation ; aucun fournisseur n'est encore connecté.

## Objectif

Faire évoluer le panneau RSI Wilder 7/14/21 vers un tableau de marché vérifiable pour :
- Coca-Cola (KO), action cotée à New York ;
- pétrole WTI, avec contrat et règle de roulement explicitement identifiés ;
- BTC et ETH, marchés crypto au comptant ;
- portefeuille OKX, séparé des cotations publiques et en lecture seule.

## Principe d'architecture

Le navigateur ne contacte jamais un fournisseur avec une clé privée. Les données passent par une couche serveur d'adaptateurs :

`RsiPanel → API CENTRAL BLOMP → MarketDataProvider → fournisseur autorisé`

Chaque adaptateur expose un contrat commun :
- instrument canonique et symbole fournisseur ;
- marché, place, devise et unité ;
- granularité et fuseau horaire ;
- clôtures historiques ordonnées ;
- source, horodatage de collecte et horodatage de marché ;
- indicateur de retard, de couverture et d'état de fraîcheur ;
- statut d'autorisation/licence d'affichage.

## Contrat de données minimal

Une observation doit contenir :
- `instrument_id` ;
- `timestamp` ISO 8601 UTC ;
- `open`, `high`, `low`, `close`, `volume` lorsque le fournisseur les propose ;
- `currency` et `unit` ;
- `provider`, `source_symbol`, `market_session` ;
- `fetched_at`, `is_delayed`, `quality_status`.

Une observation sans source, devise, unité ou horodatage exploitable ne doit pas alimenter le RSI.

## Règles par marché

### KO — Coca-Cola
- Confirmer l'identifiant de cotation et le calendrier NYSE.
- Distinguer clôture officielle, séance en cours et cours différé.
- Respecter les droits de redistribution et d'affichage du fournisseur.

### WTI
- Ne pas afficher un prix « baril » sans préciser le benchmark.
- Si le contrat futures NYMEX CL est retenu, afficher le mois d'échéance et documenter la règle de roll.
- Ne pas concaténer naïvement des contrats différents dans une série RSI.

### BTC / ETH
- Distinguer paire au comptant, devise de cotation et plateforme.
- Pour les prix publics, utiliser un flux public autorisé sans clé privée si les conditions du fournisseur le permettent.
- Garder les données de compte OKX séparées des données publiques de marché.

### Portefeuille OKX
- Mode initial : aucun accès au compte.
- Si l'utilisateur décide plus tard de connecter le compte, utiliser une clé à permissions minimales, lecture seule, sans retrait ni trading.
- La clé doit être stockée uniquement côté serveur dans un gestionnaire de secrets ; jamais dans React, le stockage local du navigateur ou les journaux.
- Toute connexion privée doit pouvoir être révoquée et afficher clairement la date de dernière synchronisation.

## Fraîcheur et résilience

- Afficher le dernier horodatage de marché et le dernier horodatage de récupération.
- Marquer explicitement les cotations différées.
- Ne jamais remplacer silencieusement une donnée manquante par une valeur précédente.
- En cas d'indisponibilité, conserver le dernier historique valide avec un badge « ancien » et bloquer l'interprétation si le seuil de fraîcheur est dépassé.
- Dédupliquer les bougies par instrument, granularité et timestamp.
- Rejeter les valeurs non positives, dates inversées, doublons et trous de série non signalés.
- Journaliser les erreurs fournisseur sans enregistrer de secrets.

## RSI et qualité analytique

- Calcul RSI Wilder 7/14/21 sur des clôtures de même granularité et de même source.
- Afficher la date de dernière clôture, la période, le nombre d'observations et l'état de fraîcheur.
- Afficher la convergence ou dispersion entre horizons comme information descriptive, jamais comme promesse de résultat.
- Stocker séparément les données brutes et les indicateurs calculés afin de permettre une reproduction du calcul.
- Les modifications de fournisseur ou de méthode doivent être historisées.

## Sélection du fournisseur — critères obligatoires

Avant de choisir un fournisseur, comparer :
1. couverture exacte KO, WTI et crypto ;
2. historique disponible et granularités ;
3. latence, différé et disponibilité ;
4. droits d'affichage, de cache et de redistribution ;
5. coûts, quotas et limites d'API ;
6. qualité, documentation, SLA et politique de conservation ;
7. possibilité d'utiliser un adaptateur serveur sans exposer de secrets.

Aucun fournisseur payant ne doit être activé sans validation du budget OWNER. Aucun fournisseur ne doit être choisi uniquement parce qu'une API répond techniquement.

## Tests d'acceptation avant mise en service

- fixtures figées et tests de conversion des symboles ;
- tests de fuseau horaire, clôture, jours fériés et changement d'échéance WTI ;
- tests de données différées, manquantes, dupliquées et hors ordre ;
- test de cohérence entre calcul local et valeurs de référence documentées ;
- test qu'aucune clé secrète n'est présente dans les bundles web, journaux ou réponses API ;
- vérification des droits contractuels du fournisseur ;
- surveillance des erreurs et de la fraîcheur.

## État actuel

- Calcul RSI Wilder 7/14/21 local : implémenté.
- Import CSV daté et validation chronologique : implémentés dans la branche de travail.
- Indicateur descriptif de convergence multi-horizon : implémenté dans la branche de travail.
- Cotations automatiques KO / WTI / BTC / ETH : non connectées.
- Portefeuille privé OKX : non connecté.
- Fournisseur et droits d'affichage : à sélectionner et valider.
- Déploiement et activation : non effectués.
