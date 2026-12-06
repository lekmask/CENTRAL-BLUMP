import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Volume2, VolumeX } from "lucide-react";

export default function VoiceAssistantControls({ disabled = false, onTranscript, reply = "" }) {
  const recognitionRef = useRef(null);
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const Recognition = typeof window !== "undefined" ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
  const canListen = Boolean(Recognition);
  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => () => {
    recognitionRef.current?.stop?.();
    if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
  }, []);

  function toggleListening() {
    if (disabled) return;
    if (listening) {
      recognitionRef.current?.stop?.();
      setListening(false);
      return;
    }
    if (!Recognition) {
      setVoiceNotice("La dictée vocale intégrée n’est pas disponible dans ce navigateur. Utilise le micro du clavier de ton téléphone.");
      return;
    }
    try {
      const recognition = new Recognition();
      recognition.lang = "fr-FR";
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onstart = () => {
        setListening(true);
        setVoiceNotice("Je t’écoute. Ta transcription restera modifiable avant l’envoi.");
      };
      recognition.onresult = event => {
        const transcript = Array.from(event.results || []).filter(result => result.isFinal).map(result => result[0]?.transcript || "").join(" ").trim();
        if (transcript) {
          onTranscript?.(transcript);
          setVoiceNotice("Transcription ajoutée au message. Relis-la puis appuie sur Envoyer.");
        }
      };
      recognition.onerror = event => {
        const messages = {
          "not-allowed": "Autorise l’accès au microphone dans les réglages du navigateur.",
          "service-not-allowed": "Le service de reconnaissance vocale est bloqué par le navigateur.",
          "no-speech": "Aucune parole détectée. Réessaie dans un endroit plus calme.",
          "audio-capture": "Aucun microphone utilisable n’a été détecté."
        };
        setVoiceNotice(messages[event.error] || "La reconnaissance vocale a rencontré un problème.");
        setListening(false);
      };
      recognition.onend = () => setListening(false);
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      setVoiceNotice("Impossible de démarrer le microphone. Vérifie les autorisations du navigateur.");
    }
  }

  function speakReply() {
    if (!canSpeak || !reply.trim()) {
      setVoiceNotice("La lecture vocale n’est pas disponible dans ce navigateur.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(reply);
    utterance.lang = "fr-FR";
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => {
      setSpeaking(false);
      setVoiceNotice("La lecture vocale a été interrompue.");
    };
    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    window.speechSynthesis?.cancel?.();
    setSpeaking(false);
  }

  return (
    <div className="assistant-voice">
      <div className="assistant-voice-buttons">
        <button type="button" className={listening ? "voice-button listening" : "voice-button"} onClick={toggleListening} disabled={disabled || !canListen}>
          {listening ? <MicOff size={16}/> : <Mic size={16}/>}
          {listening ? "Arrêter le micro" : "Parler"}
        </button>
        {canSpeak && <button type="button" className="voice-button" onClick={speaking ? stopSpeaking : speakReply} disabled={!reply.trim()}>
          {speaking ? <VolumeX size={16}/> : <Volume2 size={16}/>}
          {speaking ? "Arrêter la voix" : "Écouter la réponse"}
        </button>}
      </div>
      <p className="assistant-voice-hint" aria-live="polite">
        {voiceNotice || (!canListen ? "Micro intégré non pris en charge ici : utilise la dictée du clavier." : "Microphone et lecture vocale en français. L’envoi reste manuel.")}
      </p>
    </div>
  );
}
