# OWNER VOICE — mode d’emploi

OWNER VOICE est l’interface vocale du même agent central que la discussion écrite. La voix ne crée pas une IA distincte : elle utilise la conversation et le endpoint authentifié `central-assistant` déjà utilisés par le chat.

## Utilisation

1. Ouvrir **Discussion IA** et se connecter avec le compte OWNER autorisé.
2. Choisir **IA centrale** (agent `central-director`) pour parler au plus haut niveau de la hiérarchie.
3. Appuyer sur **Parler**, autoriser le microphone et dicter la demande en français.
4. Relire et corriger le texte transcrit dans la zone de message.
5. Appuyer sur **Envoyer** : la demande passe dans le même fil de discussion que les messages écrits.
6. Sur la dernière réponse de l’IA, appuyer sur **Écouter la réponse** pour la faire lire à voix haute.

## Confidentialité et sécurité

- La reconnaissance vocale est fournie par le navigateur. Selon le navigateur et ses réglages, le traitement audio peut dépendre de son service de reconnaissance.
- Aucun enregistrement audio n’est stocké par cette fonctionnalité : seule la transcription validée et envoyée est enregistrée dans l’historique de discussion existant.
- La dictée ne déclenche jamais automatiquement l’envoi d’une commande. L’OWNER relit la transcription et appuie sur **Envoyer**.
- La lecture vocale est déclenchée manuellement et peut être arrêtée.
- Les messages vocaux sont envoyés comme texte au même endpoint IA ; les permissions OWNER, contrôles et validations existants restent applicables.
- Aucun secret fournisseur ni clé service_role n’est ajouté au navigateur.

## Compatibilité

Le microphone intégré utilise l’API Web Speech lorsqu’elle est disponible. La lecture utilise Speech Synthesis. Si le navigateur ne prend pas en charge la reconnaissance vocale, utiliser la dictée vocale du clavier iOS/Android dans la zone de texte. Les fonctionnalités dépendent du navigateur, de l’autorisation microphone et d’une connexion HTTPS.

Cette fonctionnalité est une dictée + lecture vocale, pas un appel audio temps réel continu. Aucun déploiement ni changement de configuration Supabase n’est requis pour cette couche d’interface.
