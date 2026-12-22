"use client";
import { useEffect, useState, useRef } from "react";
import { Mic, MicOff } from "lucide-react";
import { notify } from "../kit";
interface Recognition {
  lang: string;
  start(): void;
  abort(): void;
  onresult: (e: { results: { transcript: string }[][] }) => void;
  onend: () => void;
  onerror: () => void;
}
type Factory = new () => Recognition;
export default function Voice({
  write,
  disabled,
}: {
  write: (s: string) => void;
  disabled: boolean;
}) {
  const [supported, set] = useState(false),
    [active, toggle] = useState(false);
  const engine = useRef<Recognition | null>(null);
  useEffect(() => {
    const w = window as Window & { SpeechRecognition?: Factory; webkitSpeechRecognition?: Factory };
    const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!C) return;
    const r = new C();
    r.lang = "en-IN";
    engine.current = r;
    set(true);
    r.onresult = (e) => {
      const text = e.results[0]?.[0]?.transcript;
      if (text) write(text.slice(0, 1000));
    };
    r.onerror = () => {
      toggle(false);
      notify("Voice unavailable. Check microphone permissions or type instead.");
    };
    r.onend = () => toggle(false);
    return () => {
      r.onerror = () => {};
      r.abort();
    };
  }, [write]);
  if (!supported)
    return (
      <span title="Speech recognition unavailable in this browser" aria-label="Voice unavailable">
        <MicOff size={17} />
      </span>
    );
  return (
    <button
      className="icon"
      type="button"
      disabled={disabled}
      aria-pressed={active}
      aria-label={active ? "Stop dictation" : "Dictate message"}
      onClick={() => {
        if (active) {
          engine.current?.abort();
          toggle(false);
          return;
        }
        if (
          !confirm("Your browser may send audio to its speech service. Dictate a draft for review?")
        )
          return;
        try {
          engine.current?.start();
          toggle(true);
        } catch {
          notify("Could not start speech recognition.");
        }
      }}
    >
      {active ? <MicOff size={18} /> : <Mic size={18} />}
    </button>
  );
}
