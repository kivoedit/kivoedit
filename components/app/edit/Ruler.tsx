"use client";
import { TRACK } from "./format";

/** The ruler over both timelines: a tick a second (every 5 s on long edits), labelled every 5 s. */
export function Ruler({ duration }: { duration: number }) {
  const D = duration || 1;
  const step = D < 40 ? 1 : 5;
  const ticks = Array.from({ length: Math.floor(D / step) + 1 }, (_, i) => i * step);
  return (
    <div className="relative" style={{ height: TRACK.ruler }} aria-hidden>
      {ticks.map((t) => {
        const major = t % 5 === 0 || D < 12;
        return (
          <span key={t} className="ke-ruler-tick" data-major={major ? "" : undefined} style={{ left: `${(t / D) * 100}%` }}>
            {major && <span className="absolute -top-0.5 left-1 font-mono text-[9.5px] leading-none text-faint">{t}s</span>}
          </span>
        );
      })}
    </div>
  );
}
