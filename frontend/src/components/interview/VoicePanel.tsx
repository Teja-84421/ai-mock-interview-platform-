import { useEffect, useState } from "react";
import { Mic, Square, Volume2, VolumeX } from "lucide-react";
import { Notice } from "../common/Feedback";
import { Button } from "../common/Button";
import { isBrave, useSpeechInput, useSpeechOutput, VOICE_LANGUAGES } from "../../hooks/useSpeech";

const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

interface Props { questionText: string; onTranscript: (text: string) => void }

/** Voice controls for one question. Render with key={questionId} so it resets when the question changes. */
export function VoicePanel({ questionText, onTranscript }: Props) {
  const [lang, setLang] = useState(() => store.get("voiceLang") ?? "en-IN");
  const [autoRead, setAutoRead] = useState(() => store.get("voiceAutoRead") !== "off");
  const input = useSpeechInput(lang, onTranscript);
  const output = useSpeechOutput(lang);
  const { speak, supported: canSpeak } = output;

  useEffect(() => {
    if (autoRead && canSpeak) speak(questionText);
    // read once when the question appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!input.supported) {
    return <Notice tone="warn">Voice input is not supported in this browser. Use Chrome, Edge or Safari to answer by voice, or type your answer below.</Notice>;
  }

  const toggleMic = () => {
    if (input.listening) { input.stop(); return; }
    output.cancel();
    input.start();
  };

  return (
    <div className="rounded-xl border border-line bg-canvas p-4">
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" onClick={toggleMic} aria-pressed={input.listening}
          aria-label={input.listening ? "Stop voice answer" : "Start voice answer"}
          className={`relative grid h-16 w-16 shrink-0 place-items-center rounded-full text-white shadow-lg transition-transform active:scale-95 ${input.listening ? "bg-danger" : "bg-brand-gradient"}`}>
          {input.listening && <span className="absolute inset-0 animate-ping rounded-full bg-danger/40" aria-hidden />}
          {input.listening ? <Square className="relative h-6 w-6" aria-hidden /> : <Mic className="relative h-7 w-7" aria-hidden />}
        </button>
        <div className="min-w-0 flex-1" aria-live="polite">
          <p className="font-semibold">{input.listening ? "Listening… speak your answer" : "Tap the microphone to answer by voice"}</p>
          <p className="text-sm text-muted">{input.listening ? "Tap again when you are done. You can edit the text afterwards." : "Your words appear in the box below. You can edit them before moving on."}</p>
          {input.interim && <p className="mt-1 truncate text-sm italic text-muted">{input.interim}</p>}
        </div>
      </div>

      {isBrave() && !input.error && (
        <div className="mt-3"><Notice tone="warn">You are using Brave, which blocks browser voice recognition. If the microphone fails, open this page in Chrome, Edge or Safari, or type your answer.</Notice></div>
      )}
      {input.error && <div className="mt-3"><Notice tone="warn">{input.error}</Notice></div>}

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-3 text-sm">
        {canSpeak && (
          <Button variant="secondary" size="sm" onClick={() => (output.speaking ? output.cancel() : output.speak(questionText))}
            icon={output.speaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}>
            {output.speaking ? "Stop reading" : "Read question aloud"}
          </Button>
        )}
        {canSpeak && (
          <label className="flex items-center gap-2 text-muted">
            <input type="checkbox" checked={autoRead} onChange={(e) => { setAutoRead(e.target.checked); store.set("voiceAutoRead", e.target.checked ? "on" : "off"); }} />
            Read each question automatically
          </label>
        )}
        <label className="ml-auto flex items-center gap-2 text-muted">
          Language
          <select value={lang} disabled={input.listening} aria-label="Speech language" onChange={(e) => { setLang(e.target.value); store.set("voiceLang", e.target.value); }}
            className="rounded-md border border-line px-2 py-1 text-sm">
            {VOICE_LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </label>
      </div>
      <p className="mt-2 text-xs text-muted">Your browser's speech service turns your voice into text. Only the text is saved, never the audio.</p>
    </div>
  );
}
