"use client";

import { useEffect, useRef, useState } from "react";
import { Kivo } from "../brand/Kivo";
import type { KivoCharacter, KivoMood } from "../brand/kivo-art";
import { IconCheck } from "../icons";
import { cx } from "../ui";

/** The steps an edit goes through (the same names the app shows), with sample details. */
const STEPS: Array<{ title: string; detail: string; who: KivoCharacter; mood: KivoMood }> = [
  { title: "Uploading", detail: "3 clips, 1 min 24 s of footage", who: "kivo", mood: "render" },
  { title: "Watching your clips", detail: "3 of 3 watched", who: "kivo", mood: "think" },
  { title: "Listening", detail: "214 words heard", who: "beat", mood: "listen" },
  { title: "Planning the cut", detail: "13 moments kept, 22 pauses cut", who: "snip", mood: "snip" },
  { title: "Designing the look", detail: "Text behind you", who: "hue", mood: "paint" },
  { title: "Rendering", detail: "31 s video", who: "kivo", mood: "render" },
  { title: "Final polish", detail: "Loudness and captions checked", who: "cap", mood: "think" },
  { title: "Ready", detail: "Your video is ready to post", who: "kivo", mood: "cheer" },
];
const STEP_MS = 1500;
const HOLD_MS = 3200;

/**
 * "Kivo is editing": the live status screen, played as a short demo with sample numbers. It runs only while on screen;
 * the lite tier shows the finished state and doesn't animate.
 */
export function WatchItEdit() {
  const box = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (document.documentElement.dataset.tier === "lite") {
      setStep(STEPS.length - 1);
      return;
    }
    const io = new IntersectionObserver(([e]) => setRunning(Boolean(e?.isIntersecting)), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!running) return;
    const last = step === STEPS.length - 1;
    const t = window.setTimeout(() => setStep((s) => (s + 1) % STEPS.length), last ? HOLD_MS : STEP_MS);
    return () => window.clearTimeout(t);
  }, [running, step]);

  const now = STEPS[step]!;
  const done = step === STEPS.length - 1;
  const pct = Math.round((step / (STEPS.length - 1)) * 100);
  return (
    <div ref={box} className="mx-auto grid max-w-[980px] overflow-hidden rounded-[32px] bg-white shadow-[0_0_0_1px_var(--color-edge),0_40px_80px_-50px_rgb(12_12_12/0.35)] md:grid-cols-[0.9fr_1.1fr]">
      <div className="flex flex-col items-center justify-center gap-4 bg-gradient-to-b from-[#eef5ff] to-[#f7f9fc] px-6 py-10 text-center">
        <Kivo character={now.who} mood={now.mood} size="clamp(120px, 30vw, 170px)" nap={false} label={`${now.title}: ${now.detail}`} />
        <div aria-live="polite">
          <p className="font-display text-[26px] font-extrabold tracking-[-0.03em] text-ink">{done ? "Ready!" : `${now.title}…`}</p>
          <p className="mt-1 text-[14.5px] text-fog">{now.detail}</p>
        </div>
        <div className="h-2 w-full max-w-[260px] overflow-hidden rounded-full bg-white shadow-[inset_0_0_0_1px_var(--color-edge)]">
          <div className="h-full rounded-full bg-volt transition-[width] duration-700 ease-out" style={{ width: `${Math.max(4, pct)}%` }} />
        </div>
      </div>
      <ol className="divide-y divide-edge px-5 py-4 sm:px-7">
        {STEPS.map((s, i) => {
          const state = i < step || done ? "done" : i === step ? "now" : "next";
          return (
            <li key={s.title} className={cx("flex items-center gap-3 py-2.5 transition-opacity duration-300", state === "next" && "opacity-40")}>
              <span className={cx("flex size-6 shrink-0 items-center justify-center rounded-full", state === "done" ? "bg-ink text-white" : state === "now" ? "bg-volt/10 text-volt" : "bg-surface")}>
                {state === "done" ? <IconCheck className="size-3.5" /> : state === "now" ? <span className="size-2 animate-pulse rounded-full bg-volt" /> : null}
              </span>
              <span className="min-w-0 flex-1 text-left">
                <span className="block text-[14.5px] font-semibold text-ink">{s.title}</span>
                {state !== "next" && <span className="block truncate text-[12.5px] text-faint">{s.detail}</span>}
              </span>
            </li>
          );
        })}
        <li className="pt-3 text-left text-[12px] text-faint">A demo with sample numbers, sped up.</li>
      </ol>
    </div>
  );
}
