"use client";
import { useEffect, useRef, useState } from "react";
import { cx } from "./ui";

/**
 * Speak instead of typing. Uses the browser's built-in speech recognition when it has one (Chrome, Edge, Safari),
 * otherwise records a short clip and transcribes it on the server (Groq Whisper). `onText` receives the running
 * transcript; `final` is true when the user stops.
 */
type Rec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
};
type RecCtor = new () => Rec;

export function MicButton({ onText, className, size = "md", serverFallback = true }: { onText: (text: string, final: boolean) => void; className?: string; size?: "sm" | "md"; serverFallback?: boolean }) {
  const [state, setState] = useState<"idle" | "listening" | "recording" | "transcribing">("idle");
  const [hint, setHint] = useState<string | null>(null);
  const rec = useRef<Rec | null>(null);
  const media = useRef<MediaRecorder | null>(null);
  const finalText = useRef("");

  useEffect(() => () => rec.current?.stop(), []);

  const SR = (): RecCtor | null => {
    if (typeof window === "undefined") return null;
    const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
    return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
  };

  const startSpeech = (Ctor: RecCtor) => {
    const r = new Ctor();
    r.lang = navigator.language || "en-US";
    r.interimResults = true;
    r.continuous = true;
    finalText.current = "";
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]!;
        if (res.isFinal) finalText.current += `${res[0].transcript} `;
        else interim += res[0].transcript;
      }
      onText(`${finalText.current}${interim}`.trim(), false);
    };
    r.onerror = (e) => setHint(e.error === "not-allowed" ? "Microphone is blocked — allow it in your browser's address bar." : e.error === "no-speech" ? "Didn't catch that — try again." : null);
    r.onend = () => {
      setState("idle");
      onText(finalText.current.trim(), true);
    };
    rec.current = r;
    r.start();
    setState("listening");
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setState("transcribing");
        try {
          const form = new FormData();
          form.append("audio", new Blob(chunks, { type: mr.mimeType || "audio/webm" }), "voice.webm");
          const r = await fetch("/api/transcribe", { method: "POST", body: form });
          const j = (await r.json()) as { text?: string; error?: string };
          if (!r.ok) throw new Error(j.error || "Couldn't transcribe that.");
          onText((j.text ?? "").trim(), true);
        } catch (e) {
          setHint(e instanceof Error ? e.message : "Couldn't transcribe that.");
        } finally {
          setState("idle");
        }
      };
      media.current = mr;
      mr.start();
      setState("recording");
      // Keep requests small: stop on its own after 60 s.
      setTimeout(() => mr.state === "recording" && mr.stop(), 60_000);
    } catch {
      setHint("Microphone is blocked — allow it in your browser's address bar.");
    }
  };

  const toggle = () => {
    setHint(null);
    if (state === "listening") return rec.current?.stop();
    if (state === "recording") return media.current?.stop();
    if (state !== "idle") return;
    const Ctor = SR();
    if (Ctor) startSpeech(Ctor);
    else if (serverFallback) void startRecording();
    else setHint("Voice typing works in Chrome, Edge and Safari — or inside KivoEdit after you sign in.");
  };

  const active = state === "listening" || state === "recording";
  const dim = size === "sm" ? "size-8" : "size-9";
  return (
    <span className={cx("relative inline-flex", className)}>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={active}
        aria-label={active ? "Stop voice input" : "Speak instead of typing"}
        title={active ? "Stop" : "Speak instead of typing"}
        className={cx(
          "ke-hit relative flex shrink-0 items-center justify-center rounded-full border transition active:scale-95",
          dim,
          active ? "border-volt bg-volt text-white" : state === "transcribing" ? "border-edge bg-surface text-fog" : "border-edge bg-white text-snow/80 hover:border-edge-2 hover:text-snow",
        )}
      >
        {active && <span className="absolute inset-0 animate-ping rounded-full bg-volt/35 [html[data-tier=lite]_&]:hidden" aria-hidden />}
        <svg viewBox="0 0 24 24" className="relative size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
        </svg>
      </button>
      {(active || state === "transcribing" || hint) && (
        <span role="status" className="ke-pop absolute left-1/2 top-full z-20 mt-2 w-max max-w-[240px] -translate-x-1/2 rounded-[10px] bg-deep px-3 py-1.5 text-[12px] font-medium text-white shadow-[0_10px_24px_-12px_rgb(21_26_58/0.6)]">
          {hint ?? (state === "transcribing" ? "Turning speech into text…" : "Listening… tap to stop")}
        </span>
      )}
    </span>
  );
}
