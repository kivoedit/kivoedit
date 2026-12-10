"use client";

import { useEffect, useRef, useState } from "react";
import { IconMute, IconPause, IconPlay, IconVolume } from "../icons";
import { cx } from "../ui";

/** Swap arrows. */
const IconSwap = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
    <path d="M7 4 3.5 7.5 7 11M3.5 7.5H16a4.5 4.5 0 0 1 0 9h-1M17 20l3.5-3.5L17 13M20.5 16.5H8" />
  </svg>
);

/**
 * Raw footage against the edit KivoEdit made from it, in a phone: Before / After, a swap button, sound (the edit has
 * music; the raw clip has none) and a progress bar. Only the clip on show plays, and only while the phone is on
 * screen; on the lite tier nothing plays until the play button is pressed.
 */
export function BeforeAfter({ before, after }: { before: { src: string; poster: string }; after: { src: string; poster: string } }) {
  const box = useRef<HTMLDivElement>(null);
  const raw = useRef<HTMLVideoElement>(null);
  const edit = useRef<HTMLVideoElement>(null);
  const [showAfter, setShowAfter] = useState(true);
  const [sound, setSound] = useState(false);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (document.documentElement.dataset.tier === "lite") setPaused(true);
    const io = new IntersectionObserver(([e]) => setVisible(Boolean(e?.isIntersecting && e.intersectionRatio >= 0.35)), { threshold: [0, 0.35] });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const on = showAfter ? edit.current : raw.current;
    const off = showAfter ? raw.current : edit.current;
    if (!on || !off) return;
    off.pause();
    if (!visible || paused) {
      on.pause();
      return;
    }
    if (!on.getAttribute("src")) on.src = on.dataset.src ?? "";
    void on.play().catch(() => undefined);
  }, [showAfter, visible, paused]);

  useEffect(() => {
    if (edit.current) edit.current.muted = !sound;
  }, [sound]);

  const onTime = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const v = e.currentTarget;
    if (v === (showAfter ? edit.current : raw.current) && v.duration) setProgress(v.currentTime / v.duration);
  };

  const tab = (after: boolean, label: string) => (
    <button
      type="button"
      onClick={() => setShowAfter(after)}
      aria-pressed={showAfter === after}
      className={cx("h-10 rounded-full px-5 text-[14.5px] font-semibold transition-colors", showAfter === after ? "bg-ink text-white" : "text-fog hover:text-ink")}
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex rounded-full bg-white p-1 shadow-[inset_0_0_0_1px_var(--color-edge)]" role="group" aria-label="Show">
        {tab(false, "Before")}
        {tab(true, "After")}
      </div>
      <div ref={box} className="relative">
        <div className="relative aspect-[9/16] w-[min(74vw,320px)] overflow-hidden rounded-[40px] bg-ink p-[9px] shadow-[0_40px_80px_-40px_rgb(12_12_12/0.6),0_0_0_1px_rgb(12_12_12/0.9)]">
          <div className="relative size-full overflow-hidden rounded-[32px] bg-night-4">
            {[
              { ref: raw, clip: before, on: !showAfter },
              { ref: edit, clip: after, on: showAfter },
            ].map(({ ref, clip, on }) => (
              <div key={clip.src} className={cx("absolute inset-0 transition-opacity duration-300", on ? "opacity-100" : "opacity-0")} aria-hidden={!on}>
                {/* eslint-disable-next-line @next/next/no-img-element -- lazy poster under the video */}
                <img src={clip.poster} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
                <video ref={ref} data-src={clip.src} muted loop playsInline preload="none" disablePictureInPicture onTimeUpdate={onTime} className="absolute inset-0 size-full object-cover" />
              </div>
            ))}
            <span className="tag absolute left-3 top-3 z-10 bg-white/90 text-ink">{showAfter ? "After: KivoEdit" : "Before: raw clip"}</span>
            <div className="absolute inset-x-3 bottom-3 z-10 flex items-center gap-2">
              <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play" : "Pause"} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/90 text-ink">
                {paused ? <IconPlay className="ml-0.5 size-4" /> : <IconPause className="size-4" />}
              </button>
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/35">
                <div className="h-full origin-left rounded-full bg-white transition-transform duration-300 ease-linear" style={{ transform: `scaleX(${progress})` }} />
              </div>
              <button
                type="button"
                onClick={() => setSound((s) => !s)}
                disabled={!showAfter}
                aria-label={!showAfter ? "The raw clip has no sound" : sound ? "Mute" : "Play with sound"}
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/90 text-ink disabled:opacity-50"
              >
                {sound && showAfter ? <IconVolume className="size-4" /> : <IconMute className="size-4" />}
              </button>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowAfter((a) => !a)}
          aria-label={showAfter ? "Show the raw clip" : "Show the edit"}
          className="absolute -right-5 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-volt text-white shadow-[0_10px_24px_-10px_rgb(0_117_253/0.8)] transition-transform hover:scale-105 sm:-right-6"
        >
          <IconSwap className="size-5" />
        </button>
      </div>
    </div>
  );
}
