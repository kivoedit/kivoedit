"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useMotionPaused } from "@/lib/motion";
import { IconArrowRight, IconMute, IconVolume } from "../icons";

export interface ShowcaseItem {
  id: string;
  label: string;
  blurb: string;
  src: string;
  poster: string;
  facts: Array<[string, string]>;
  href: string;
}

/** One real export: loads near the viewport, plays muted while visible, sound on request (one card at a time). */
function Clip({ item, sound, onSound, copy }: { item: ShowcaseItem; sound: boolean; onSound: () => void; copy: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [armed, setArmed] = useState(false);
  const [visible, setVisible] = useState(false);
  const paused = useMotionPaused();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        const on = Boolean(e?.isIntersecting);
        setVisible(on);
        if (on) setArmed(true);
      },
      { rootMargin: "120px 240px", threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el || !armed) return;
    if (visible && (!paused || sound)) void el.play().catch(() => undefined);
    else el.pause();
  }, [armed, visible, paused, sound]);

  // The second copy only exists so the row loops without a gap: hidden from screen readers and the tab order.
  const tab = copy ? -1 : undefined;
  return (
    <figure aria-hidden={copy || undefined} className="group m-0 w-[228px] shrink-0 sm:w-[260px]">
      <div data-tilt="9" className="relative aspect-[9/16] overflow-hidden rounded-[26px] border-[5px] border-white bg-night-4 shadow-[0_24px_50px_-26px_rgb(12_12_12/0.45),0_0_0_1px_rgb(12_12_12/0.06)]">
        <video ref={ref} src={armed ? item.src : undefined} poster={item.poster} muted={!sound} loop playsInline preload="none" className="pointer-events-none absolute inset-0 size-full object-cover" />
        <span className="chip-glass pointer-events-none absolute left-2.5 top-2.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold tracking-[-0.01em] text-ink">{item.label}</span>
        <button
          type="button"
          tabIndex={tab}
          onClick={onSound}
          aria-label={sound ? `Mute ${item.label}` : `Play ${item.label} with sound`}
          className="chip-glass absolute bottom-2.5 right-2.5 flex size-10 items-center justify-center rounded-full text-ink transition hover:scale-110"
        >
          {sound ? <IconVolume className="size-4" /> : <IconMute className="size-4" />}
        </button>
      </div>
      <figcaption className="mt-4 px-1">
        <p className="text-[15px] leading-snug text-faint">{item.blurb}</p>
        <Link href={item.href} tabIndex={tab} className="mt-2 inline-flex items-center gap-1 text-[14px] font-semibold text-snow underline decoration-edge-2 underline-offset-4 transition hover:decoration-snow">
          Make one like this <IconArrowRight className="size-3.5" />
        </Link>
      </figcaption>
    </figure>
  );
}

/**
 * A row of real edits that just keeps rolling, endlessly and at one steady speed: no arrows, no dragging, no pausing
 * under the pointer. Two identical sets side by side slide left by exactly one set, so the loop has no seam. The
 * sound buttons still work; a card that rolls out of view stops playing.
 */
export function ShowcaseClient({ items }: { items: ShowcaseItem[] }) {
  const [sound, setSound] = useState<string | null>(null);
  const set = (copy: number) => (
    <div key={copy} className="flex shrink-0 gap-5 pr-5">
      {items.map((it) => {
        const key = `${copy}:${it.id}`;
        return <Clip key={key} item={it} copy={copy > 0} sound={sound === key} onSound={() => setSound((s) => (s === key ? null : key))} />;
      })}
    </div>
  );
  return (
    <div className="showcase-fade overflow-hidden pb-6 pt-2">
      <div className="showcase-roll flex w-max" style={{ "--roll-speed": `${Math.max(40, items.length * 7)}s` } as CSSProperties}>
        {set(0)}
        {set(1)}
      </div>
    </div>
  );
}
