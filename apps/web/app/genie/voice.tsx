"use client";
import { useEffect, useState, useRef } from "react";
import { Mic, MicOff, Volume2, Square } from "lucide-react";
import { notify } from "../kit";
interface Recognition {
  lang: string;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onstart: () => void;
  onaudiostart: () => void;
  onspeechstart: () => void;
  abort(): void;
  onresult: (e: { results: ArrayLike<{ 0?: { transcript: string }; isFinal: boolean }> }) => void;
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
  const [stage, stageTo] = useState<"idle" | "starting" | "listening" | "finishing">("idle"),
    [status, report] = useState(""),
    [supported, set] = useState(false),
    [audio, sound] = useState(false),
    [playing, play] = useState(false),
    [lang, choose] = useState("en-IN");
  const active = stage !== "idle";
  const timer = useRef<number | undefined>(undefined);
  const engine = useRef<Recognition | null>(null);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  function cancel() {
    window.clearTimeout(timer.current);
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
      stageTo("idle");
      report("");
      hush();
      play(false);
    }
  }, [disabled]);
  function listen() {
    const C = recognizer();
    if (!C || engine.current || disabled) return;
    try {
      hush();
      play(false);
      const r = new C();
      engine.current = r;
      r.lang = lang;
      r.interimResults = true;
      let heard = "";
      const finish = (error?: string) => {
        if (engine.current !== r) return;
        window.clearTimeout(timer.current);
        engine.current = null;
        stageTo("idle");
        if (error || !heard) {
          report(error || "No speech detected. Try again closer to your microphone.");
          return;
        }
        write(heard.slice(0, 1000));
        report("");
      };
      const started = () => {
        if (engine.current !== r) return;
        window.clearTimeout(timer.current);
        stageTo("listening");
        report("Listening…");
      };
      r.onstart = started;
      r.onaudiostart = started;
      r.onspeechstart = () => {
        if (engine.current === r) report("Speech detected…");
      };
      r.onresult = (event) => {
        if (engine.current !== r) return;
        const results = Array.from(event.results);
        heard = results
          .map((result) => result[0]?.transcript?.trim())
          .filter(Boolean)
          .join(" ");
        if (results.length && results.every((result) => result.isFinal)) finish();
        else if (heard) report(heard.slice(-120));
      };
      r.onerror = ({ error }) => {
        const messages: Record<string, string> = {
          "not-allowed":
            "Microphone blocked. Allow the microphone in site settings and your device settings, then try again.",
          "service-not-allowed":
            "Speech recognition is blocked. Try another browser or type your message.",
          "audio-capture": "Can’t access your microphone. Check your input device and try again.",
          network: "Can’t reach the speech service. Check your connection or type your message.",
          "no-speech": "No speech detected. Try speaking closer to your microphone.",
          "language-not-supported": "Choose another dictation language or type your message.",
        };
        finish(messages[error] ?? "Dictation stopped. Please try again or type your message.");
      };
      r.onend = () => finish();
      stageTo("starting");
      report("Starting microphone… Allow access if prompted.");
      timer.current = window.setTimeout(() => {
        if (engine.current !== r) return;
        cancel();
        stageTo("idle");
        report("Microphone didn’t start. Check site permissions and try again.");
      }, 20000);
      r.start();
    } catch {
      cancel();
      stageTo("idle");
      report("Could not start dictation. Check microphone access or type your message.");
    }
  }
  function done() {
    const r = engine.current;
    if (!r) return;
    stageTo("finishing");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (engine.current === r) {
        r.onend();
        r.abort();
      }
    }, 3500);
    try {
      r.stop();
    } catch {
      r.onend();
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
          {!active ? (
            <button
              type="button"
              className="chip row"
              disabled={disabled}
              onClick={listen}
              aria-describedby="speech-info"
            >
              <Mic size={15} /> Dictate message
            </button>
          ) : (
            <>
              <button
                type="button"
                className="chip row"
                disabled={stage !== "listening"}
                onClick={done}
              >
                <Square size={15} /> {stage === "finishing" ? "Finishing…" : "Done"}
              </button>
              <button
                type="button"
                className="chip row"
                onClick={() => {
                  cancel();
                  stageTo("idle");
                  report("");
                }}
              >
                <MicOff size={15} />
                Cancel recording
              </button>
            </>
          )}
          {!active && !status && (
            <small id="speech-info">
              Dictation may send audio to your browser’s speech service.
            </small>
          )}
          {status && (
            <span id="speech-info" role="status" className="max-w-full wrap-anywhere">
              {status}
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
