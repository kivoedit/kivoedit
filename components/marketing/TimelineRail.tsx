"use client";

import { useEffect, useRef, useState } from "react";
import { Kivo } from "../brand/Kivo";
import { cx } from "../ui";

/** A section of the page as a clip on the timeline: its element id, its label and its colour. */
export interface RailClip {
  id: string;
  label: string;
  color: string;
}

interface Laid extends RailClip {
  top: number;
  height: number;
}

/** The page is "edited" as a one-minute video: the playhead's place in the page as a timecode. */
const PAGE_SECONDS = 60;
const timecode = (f: number) => {
  const s = Math.max(0, Math.min(PAGE_SECONDS, Math.round(f * PAGE_SECONDS)));
  return `00:${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * KivoEdit's signature: the page as an edit. A small editing timeline sits in the bottom corner (wide screens), each
 * section of the page a clip in its own colour, sized by its height, with a cut between clips. The playhead follows
 * the scroll with Kivo riding on top, the timecode counts, and a click on a clip jumps there. Sections that aren't on
 * the page (the review wall before there are real reviews) are left out. It appears after the first screen.
 */
export function TimelineRail({ clips }: { clips: RailClip[] }) {
  const [laid, setLaid] = useState<Laid[]>([]);
  const [f, setF] = useState(0);
  const [show, setShow] = useState(false);
  const frame = useRef(0);

  useEffect(() => {
    const layout = () => {
      const out: Laid[] = [];
      for (const c of clips) {
        const el = document.getElementById(c.id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        out.push({ ...c, top: r.top + window.scrollY, height: r.height });
      }
      setLaid(out);
    };
    const onScroll = () => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        setF(max > 0 ? window.scrollY / max : 0);
        setShow(window.scrollY > window.innerHeight * 0.6);
      });
    };
    layout();
    onScroll();
    const ro = new ResizeObserver(layout);
    ro.observe(document.body);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame.current);
    };
  }, [clips]);

  if (!laid.length) return null;
  const total = laid.reduce((t, c) => t + c.height, 0);
  // Where the playhead is: the clip under the middle of the screen, and how far through it.
  const mid = (typeof window === "undefined" ? 0 : window.scrollY + window.innerHeight / 2) || 0;
  let at = 0;
  let current = laid[0]!;
  for (const c of laid) {
    if (mid >= c.top + c.height) at += c.height;
    else {
      current = c;
      at += Math.max(0, Math.min(c.height, mid - c.top));
      break;
    }
  }
  const p = Math.max(0, Math.min(1, total ? at / total : f));

  return (
    <nav
      aria-label="Page timeline"
      className={cx(
        "fixed bottom-5 right-5 z-40 hidden w-[min(540px,calc(100vw-40px))] rounded-[22px] bg-deep p-2.5 pb-2 pt-9 text-white shadow-[0_24px_60px_-20px_rgb(12_16_48/0.6)] ring-1 ring-white/10 transition-[opacity,transform] duration-500 lg:block",
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0",
      )}
    >
      <div className="relative flex h-9 gap-[3px] rounded-[12px] bg-white/5 p-[3px]">
        {laid.map((c) => (
          <a
            key={c.id}
            href={`#${c.id}`}
            aria-current={c.id === current.id ? "location" : undefined}
            className={cx("relative flex min-w-0 items-center overflow-hidden rounded-[8px] px-2 text-[11px] font-bold text-white/95 transition-[filter,opacity] hover:brightness-110", c.id === current.id ? "opacity-100" : "opacity-60 hover:opacity-90")}
            style={{ flex: `${c.height} 1 0`, background: c.color }}
          >
            <span className="truncate">{c.label}</span>
            <span aria-hidden className="rail-wave absolute inset-x-0 bottom-0 h-2.5 opacity-40" />
          </a>
        ))}
        {/* The playhead, with Kivo riding it. */}
        <span aria-hidden className="pointer-events-none absolute -top-[30px] bottom-[-4px] w-0" style={{ left: `calc(3px + ${p} * (100% - 6px))` }}>
          <span className="absolute -left-[1px] top-[26px] bottom-0 w-[2px] rounded-full bg-white shadow-[0_0_10px_rgb(255_255_255/0.8)]" />
          <span className="absolute -left-[5px] top-[22px] size-[10px] rotate-45 rounded-[2px] bg-white" />
          <span className="absolute -left-[14px] top-0 block w-[28px]">
            <Kivo character="kivo" mood="cheer" size="100%" nap={false} tap={false} still />
          </span>
        </span>
      </div>
      <div className="flex items-center justify-between px-1.5 pt-2 text-[11.5px] font-semibold">
        <span className="inline-flex items-center gap-1.5 text-white/80">
          <span aria-hidden className="size-2 animate-pulse rounded-full bg-hot" />
          Kivo is editing this page
        </span>
        <span className="font-mono tabular-nums text-white/90">
          {timecode(p)} <span className="text-white/40">/ 00:01:00</span>
        </span>
      </div>
    </nav>
  );
}
