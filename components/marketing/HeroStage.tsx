"use client";

import { useEffect, useRef } from "react";
import { ShowcaseVideo } from "./media";
import { clipById } from "./showcase-data";

/** The styles' own edits on the ring, in the order they turn past. */
const RING = ["look-headline", "look-chrome", "look-gilded", "look-pulse", "look-glass", "look-velvet", "look-notebook", "look-poster", "look-archive"];

/** Timeline clips under the phone, as flex weights and colours. */
const TRACK: Array<[number, string]> = [
  [14, "#3461d1"],
  [9, "#ff1461"],
  [18, "#7c4dff"],
  [11, "#18a874"],
  [16, "#ff8a3d"],
  [12, "#f5b400"],
];

/**
 * The hero's 3D stage: KivoEdit's edits on a slowly turning ring in perspective (poster images, so nine cards cost
 * nine pictures, not nine videos), one phone in front playing a real edit, and a timeline under it with a playhead.
 * The whole stage leans toward the pointer and tips back as the page scrolls. Every move is a transform on one
 * element per frame (CSS custom properties, written at most once a frame), so it stays smooth on slow machines.
 * Reduced motion, the lite tier and paused motion get the same stage, standing still (app/globals.css, .stage-*).
 */
export function HeroStage() {
  const stage = useRef<HTMLDivElement>(null);
  const front = clipById("look-gilded");

  useEffect(() => {
    const el = stage.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const html = document.documentElement;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let frame = 0;
    const tick = () => {
      frame = 0;
      if (html.dataset.tier === "lite" || html.dataset.motion === "paused") return;
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      const scroll = Math.min(1, window.scrollY / window.innerHeight);
      el.style.setProperty("--sx", `${(cy * -6 + scroll * 14).toFixed(2)}deg`);
      el.style.setProperty("--sy", `${(cx * 10).toFixed(2)}deg`);
      el.style.setProperty("--sz", `${(scroll * -120).toFixed(1)}px`);
      if (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001) frame = requestAnimationFrame(tick);
    };
    const kick = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = e.clientX / window.innerWidth - 0.5;
      ty = e.clientY / window.innerHeight - 0.5;
      kick();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", kick, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", kick);
    };
  }, []);

  return (
    <div aria-hidden className="stage-wrap relative mx-auto aspect-square w-full max-w-[620px]">
      <div className="stage-glow" />
      <div ref={stage} className="stage absolute inset-0">
        <div className="stage-ring">
          {RING.map((id, i) => {
            const clip = clipById(id);
            return clip ? (
              <div key={id} className="stage-card" style={{ ["--i" as string]: i, ["--n" as string]: RING.length }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={clip.poster} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
              </div>
            ) : null;
          })}
        </div>
        <div className="stage-phone">
          <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[26px] border-[6px] border-[#1d2350] bg-[#0b0f26] shadow-[0_40px_80px_-30px_rgb(0_0_0/0.9),0_0_0_1px_rgb(255_255_255/0.08)]">
            {front && <ShowcaseVideo clip={front} />}
            <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-white backdrop-blur">
              <span className="rec-dot size-1.5 rounded-full bg-hot" /> Rendering
            </span>
          </div>
          <div className="mt-3 rounded-[12px] bg-[#0b0f26]/90 p-1.5 shadow-[0_20px_40px_-20px_rgb(0_0_0/0.9)] ring-1 ring-white/10">
            <div className="stage-track relative flex h-6 gap-1">
              {TRACK.map(([w, c], i) => (
                <span key={i} className="rounded-[5px]" style={{ flex: w, background: c }} />
              ))}
              <span className="stage-playhead absolute -top-1 bottom-[-4px] w-0.5 rounded-full bg-white shadow-[0_0_8px_#fff]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
