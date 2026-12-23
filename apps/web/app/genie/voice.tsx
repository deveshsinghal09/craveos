"use client";
import { useEffect, useState, useRef } from "react";
import { Mic, MicOff, Volume2, Square } from "lucide-react";
import { notify } from "../kit";
interface Recognition {
  lang: string;
  start(): void;
  abort(): void;
  onresult: (e: { results: { transcript: string }[][] }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
}
type Factory = new () => Recognition;
export default function Voice({
  write,
  disabled,
  answer,
}: {
  write: (s: string) => void;
  disabled: boolean;
  answer: string;
}) {
  const [active, toggle] = useState(false),
    [supported, set] = useState(false),
    [audio, sound] = useState(false),
    [playing, play] = useState(false),
    [lang, choose] = useState("en-IN");
  const engine = useRef<Recognition | null>(null);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  function cancel() {
    const r = engine.current;
    engine.current = null;
    r?.abort();
  }
  function hush() {
    if (utterance.current) {
      utterance.current = null;
      window.speechSynthesis.cancel();
    }
  }
  useEffect(() => {
    set(!!recognizer());
    sound(!!window.speechSynthesis && !!window.SpeechSynthesisUtterance);
    return () => {
      cancel();
      hush();
    };
  }, []);
  useEffect(() => {
    if (disabled) {
      cancel();
      toggle(false);
      hush();
      play(false);
    }
  }, [disabled]);
  function listen() {
    if (active) {
      cancel();
      toggle(false);
      return;
    }
    const C = recognizer();
    if (
      !C ||
      !confirm("Your browser may send audio to its speech service. Dictate a draft for review?")
    )
      return;
    try {
      hush();
      play(false);
      const r = new C();
      engine.current = r;
      r.lang = lang;
      const finish = () => {
        if (engine.current === r) {
          engine.current = null;
          toggle(false);
        }
      };
      r.onresult = (e) => {
        if (engine.current !== r) return;
        const text = e.results[0]?.[0]?.transcript;
        if (text) write(text.slice(0, 1000));
        finish();
      };
      r.onerror = (e) => {
        if (engine.current !== r) return;
        notify(
          e.error === "not-allowed"
            ? "Microphone blocked. Allow microphone access in browser settings or type instead."
            : "Dictation unavailable. Try again or type your request.",
        );
        finish();
      };
      r.onend = finish;
      toggle(true);
      r.start();
    } catch {
      engine.current = null;
      toggle(false);
      notify("Could not start dictation. Type instead.");
    }
  }
  function speak() {
    if (playing) {
      hush();
      play(false);
      return;
    }
    try {
      const u = new SpeechSynthesisUtterance(answer);
      u.lang = /[\u0900-\u097f]/.test(answer) ? "hi-IN" : "en-IN";
      utterance.current = u;
      u.onend = () => {
        if (utterance.current === u) {
          utterance.current = null;
          play(false);
        }
      };
      u.onerror = () => {
        if (utterance.current === u) {
          utterance.current = null;
          play(false);
          notify("Playback unavailable. Read the reply above.");
        }
      };
      play(true);
      window.speechSynthesis.speak(u);
    } catch {
      play(false);
      notify("Playback unavailable.");
    }
  }
  return (
    <div className="row hint" aria-label="Voice controls">
      {supported ? (
        <>
          <select
            aria-label="Dictation language"
            value={lang}
            disabled={active}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="en-IN">EN · India</option>
            <option value="hi-IN">हिन्दी</option>
          </select>
          <button
            className="chip row"
            type="button"
            disabled={disabled && !active}
            onClick={listen}
            aria-pressed={active}
          >
            {active ? <MicOff size={15} /> : <Mic size={15} />}
            {active ? "Cancel recording" : "Dictate message"}
          </button>
          {active && (
            <span role="status" className="listening">
              Listening…
            </span>
          )}
        </>
      ) : (
        <span>Dictation unavailable · Type instead</span>
      )}
      {audio && answer && (
        <button type="button" className="chip row" disabled={active || disabled} onClick={speak}>
          {playing ? <Square size={15} /> : <Volume2 size={15} />}
          {playing ? "Stop playback" : "Read reply"}
        </button>
      )}
      {!audio && answer && <span>Playback unavailable</span>}
    </div>
  );
}
function recognizer() {
  const w = window as Window & { SpeechRecognition?: Factory; webkitSpeechRecognition?: Factory };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}
