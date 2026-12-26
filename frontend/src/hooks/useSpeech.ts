import { useCallback, useEffect, useRef, useState } from "react";

/** Minimal typings for the Web Speech API (not included in TypeScript's DOM lib). */
interface RecognitionResult { isFinal: boolean; 0: { transcript: string } }
interface RecognitionEvent { resultIndex: number; results: { length: number; [i: number]: RecognitionResult } }
interface Recognition {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort?(): void;
}
type RecognitionCtor = new () => Recognition;

const getCtor = (): RecognitionCtor | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/** Brave exposes the speech API but blocks the Google speech service it depends on, so recognition always fails. */
export const isBrave = () => typeof navigator !== "undefined" && "brave" in navigator;

export const isSpeechInputSupported = () => getCtor() !== null;
export const isSpeechOutputSupported = () =>
  typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";

export const VOICE_LANGUAGES = [
  { code: "en-IN", label: "English (India)" },
  { code: "en-US", label: "English (US)" },
  { code: "en-GB", label: "English (UK)" },
];

function errorMessage(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access is blocked. Allow it from the lock icon in your browser's address bar, then try again.";
    case "audio-capture":
      return "No microphone was found. Connect one or type your answer instead.";
    case "network":
      return isBrave()
        ? "Brave blocks the speech service that voice input relies on. Open this site in Chrome, Edge or Safari to use voice, or keep typing."
        : "The browser's speech service could not be reached. Check your connection or try Chrome or Edge. You can keep typing.";
    default:
      return "Voice input stopped unexpectedly. You can restart it or type your answer.";
  }
}

/** Speech-to-text. Calls onFinal with each finished phrase; keeps listening through pauses. */
export function useSpeechInput(lang: string, onFinal: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<Recognition | null>(null);
  const wantRef = useRef(false);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;

  const stop = useCallback(() => {
    wantRef.current = false;
    recRef.current?.stop();
    setListening(false);
    setInterim("");
  }, []);

  const start = useCallback(() => {
    const Ctor = getCtor();
    if (!Ctor) { setError("Voice input is not supported in this browser."); return; }
    setError(null);
    wantRef.current = true;
    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let partial = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) { const t = r[0].transcript.trim(); if (t) onFinalRef.current(t); } else partial += r[0].transcript;
      }
      setInterim(partial);
    };
    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      wantRef.current = false;
      setListening(false);
      setInterim("");
      setError(errorMessage(e.error));
    };
    rec.onend = () => {
      if (wantRef.current) {
        try { rec.start(); } catch { /* already restarting */ }  // browsers end sessions after a silence
      } else { setListening(false); setInterim(""); }
    };
    recRef.current = rec;
    try { rec.start(); setListening(true); } catch { setError("Could not start the microphone."); wantRef.current = false; }
  }, [lang]);

  useEffect(() => () => { wantRef.current = false; try { recRef.current?.abort?.(); } catch { /* ignore */ } }, []);
  return { supported: isSpeechInputSupported(), listening, interim, error, start, stop };
}

/** Text-to-speech for reading questions aloud. */
export function useSpeechOutput(lang: string) {
  const supported = isSpeechOutputSupported();
  const [speaking, setSpeaking] = useState(false);

  const cancel = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, [supported]);

  const speak = useCallback((text: string) => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = 0.98;
    u.onstart = () => setSpeaking(true);
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
  }, [supported, lang]);

  useEffect(() => () => { if (supported) window.speechSynthesis?.cancel(); }, [supported]);
  return { supported, speaking, speak, cancel };
}
