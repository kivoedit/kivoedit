"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useMotionPaused } from "@/lib/motion";
import { IconArrowRight, IconChevronLeft, IconMute, IconVolume } from "../icons";
import { cx } from "../ui";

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
function Clip({ item, sound, onSound }: { item: ShowcaseItem; sound: boolean; onSound: () => void }) {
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
      { rootMargin: "200px 200px", threshold: 0.4 },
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

  return (
    <figure className="group m-0 w-[220px] shrink-0 snap-start sm:w-[250px]">
      <div className="relative aspect-[9/16] overflow-hidden rounded-[22px] border-4 border-white bg-night-4 shadow-[0_20px_44px_-24px_rgb(12_12_12/0.4),0_0_0_1px_rgb(12_12_12/0.06)] transition duration-500 group-hover:-translate-y-1.5">
        <video ref={ref} src={armed ? item.src : undefined} poster={item.poster} muted={!sound} loop playsInline preload="none" className="absolute inset-0 size-full object-cover" />
        <button
          type="button"
          onClick={onSound}
          aria-label={sound ? `Mute ${item.label}` : `Play ${item.label} with sound`}
          className="chip-glass absolute bottom-2.5 right-2.5 flex size-9 items-center justify-center rounded-full text-ink transition hover:scale-105"
        >
          {sound ? <IconVolume className="size-4" /> : <IconMute className="size-4" />}
        </button>
      </div>
      <figcaption className="mt-4 px-1">
        <p className="text-[16px] font-semibold tracking-[-0.01em] text-snow">{item.label}</p>
        <p className="mt-0.5 text-[14px] text-faint">{item.blurb}</p>
        <Link href={item.href} className="mt-2.5 inline-flex items-center gap-1 text-[14px] font-medium text-snow underline decoration-edge-2 underline-offset-4 transition hover:decoration-snow">
          Make one like this <IconArrowRight className="size-3.5" />
        </Link>
      </figcaption>
    </figure>
  );
}

/** A row of real edits you can scroll or step through; arrows on desktop, swipe on phones. */
export function ShowcaseClient({ items }: { items: ShowcaseItem[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [sound, setSound] = useState<string | null>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  const update = () => {
    const el = track.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  };
  useEffect(() => {
    update();
    const el = track.current;
    el?.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  const step = (dir: 1 | -1) => track.current?.scrollBy({ left: dir * 540, behavior: "smooth" });

  return (
    <div className="relative">
      <div className="mx-auto mb-6 flex max-w-[1180px] justify-end gap-2 px-5">
        {[-1, 1].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => step(d as 1 | -1)}
            disabled={d === -1 ? edge.start : edge.end}
            aria-label={d === -1 ? "Previous videos" : "Next videos"}
            className="flex size-11 items-center justify-center rounded-full border border-edge bg-white text-snow shadow-soft transition hover:border-edge-2 disabled:opacity-35"
          >
            <IconChevronLeft className={cx("size-5", d === 1 && "rotate-180")} />
          </button>
        ))}
      </div>
      <div ref={track} className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-5 pb-6 sm:px-[max(20px,calc((100vw-1180px)/2+20px))]" style={{ scrollPaddingInline: "20px" }}>
        {items.map((it) => (
          <Clip key={it.id} item={it} sound={sound === it.id} onSound={() => setSound((s) => (s === it.id ? null : it.id))} />
        ))}
      </div>
    </div>
  );
}
