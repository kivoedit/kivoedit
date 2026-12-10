"use client";

import { useEffect, useRef, useState } from "react";
import { IconPause, IconPlay } from "../icons";
import { cx } from "../ui";

/** At most this many site videos decode at once; the rest wait their turn (old phones choke on more). */
const MAX_PLAYING = 6;
const playing = new Set<HTMLVideoElement>();
const waiting = new Set<HTMLVideoElement>();

function start(v: HTMLVideoElement) {
  if (playing.has(v)) return;
  if (playing.size >= MAX_PLAYING) {
    waiting.add(v);
    return;
  }
  waiting.delete(v);
  playing.add(v);
  void v.play().catch(() => playing.delete(v));
}

function stop(v: HTMLVideoElement) {
  waiting.delete(v);
  if (!playing.delete(v)) return;
  v.pause();
  const next = waiting.values().next().value;
  if (next) start(next);
}

/**
 * A muted looping clip for the site. The poster is a lazy <img> (a video's poster attribute downloads at once, even
 * far below the fold); the video loads 400 px before it scrolls in and plays while at least half of it shows. On the
 * lite tier (app/layout.tsx) nothing plays by itself: a tap plays or pauses it.
 */
export function LoopVideo({ src, poster, className, playLabel = "Play the example" }: { src: string; poster: string; className?: string; playLabel?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [lite, setLite] = useState(false);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const load = () => {
      if (!v.getAttribute("src")) v.src = src;
    };
    if (document.documentElement.dataset.tier === "lite") {
      setLite(true);
      return () => stop(v);
    }
    const near = new IntersectionObserver(([e]) => e?.isIntersecting && load(), { rootMargin: "400px 0px" });
    const seen = new IntersectionObserver(
      ([e]) => {
        if (e && e.intersectionRatio >= 0.5) {
          load();
          start(v);
        } else stop(v);
      },
      { threshold: [0, 0.5] },
    );
    near.observe(v);
    seen.observe(v);
    return () => {
      near.disconnect();
      seen.disconnect();
      stop(v);
    };
  }, [src]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (!v.getAttribute("src")) v.src = src;
    if (v.paused) void v.play().then(() => setOn(true), () => setOn(false));
    else {
      v.pause();
      setOn(false);
    }
  };

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- a lazy poster under the video, not a content image */}
      <img src={poster} alt="" loading="lazy" decoding="async" className={cx("absolute inset-0 size-full object-cover", className)} />
      <video ref={ref} muted loop playsInline preload="none" disablePictureInPicture aria-hidden tabIndex={-1} className={cx("absolute inset-0 size-full object-cover", className)} />
      {lite && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggle();
          }}
          aria-label={on ? "Pause" : playLabel}
          className="absolute left-1/2 top-1/2 z-10 flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink shadow-soft"
        >
          {on ? <IconPause className="size-5" /> : <IconPlay className="ml-0.5 size-5" />}
        </button>
      )}
    </>
  );
}
