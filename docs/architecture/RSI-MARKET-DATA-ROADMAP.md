# RSI — architecture des données de marché

Mise à jour : 9 décembre 2026  
Statut : spécification de préparation ; aucun fournisseur n'est encore connecté.

## Objectif
Faire évoluer le panneau RSI Wilder 7/14/21 vers un tableau vérifiable pour Coca-Cola (KO), WTI avec contrat et règle de roulement explicites, BTC et ETH au comptant, et portefeuille OKX séparé en lecture seule.

## Architecture
`RsiPanel → API CENTRAL BLOMP → MarketDataProvider → fournisseur autorisé`

Chaque adaptateur doit exposer instrument canonique, symbole fournisseur, marché/place/devise/unité, granularité/fuseau, historique ordonné, source, horodatages de marché et de collecte, retard, fraîcheur et droits d'affichage. Aucune clé privée dans le navigateur.

## Contrat minimal
Chaque observation doit fournir instrument_id, timestamp ISO UTC, OHLCV si disponible, devise, unité, fournisseur, symbole source, séance, fetched_at, is_delayed et quality_status. Une donnée sans source, devise, unité ou horodatage exploitable ne doit pas alimenter le RSI.

## Règles par marché
- KO : confirmer cotation et calendrier NYSE ; distinguer clôture officielle, séance en cours et cours différé.
- WTI : préciser benchmark ; si contrat NYMEX CL, afficher échéance et règle de roll ; ne pas concaténer naïvement des contrats.
- BTC/ETH : préciser paire, devise et plateforme ; utiliser uniquement un flux public autorisé.
- OKX : aucun accès au compte initialement ; si connexion ultérieure, clé lecture seule sans trading/retrait, serveur uniquement, révocable, jamais dans React/localStorage/logs.

## Fraîcheur et résilience
Afficher timestamps marché et récupération ; marquer les données différées ; ne pas remplacer silencieusement les données manquantes ; conserver les dernières données valides comme anciennes et bloquer l'interprétation si trop anciennes ; dédupliquer par instrument/granularité/timestamp ; rejeter valeurs non positives, dates inversées, doublons et trous non signalés.

## RSI
Calcul Wilder 7/14/21 sur clôtures d'une même granularité et source. Afficher date de dernière clôture, période, nombre d'observations et fraîcheur. Les signaux sont descriptifs, jamais une garantie. Conserver données brutes et indicateurs séparément.

## Sélection du fournisseur
Comparer couverture, historique/granularités, latence, droits d'affichage/cache/redistribution, coûts/quotas, qualité, documentation/SLA, conservation et sécurité. Aucun fournisseur payant sans validation OWNER.

## Tests avant mise en service
Fixtures figées ; conversions symboles ; fuseaux/clôtures/jours fériés/roll WTI ; données retardées/manquantes/dupliquées/hors ordre ; cohérence du RSI ; absence de secrets dans bundles/logs/API ; validation des droits ; surveillance fraîcheur/erreurs.

## État
- Calcul Wilder local et import CSV daté : implémentés dans cette branche.
- Cotations automatiques KO/WTI/BTC/ETH : non connectées.
- Portefeuille OKX : non connecté.
- Fournisseur et droits d'affichage : à sélectionner et valider.
- Déploiement : non effectué.
