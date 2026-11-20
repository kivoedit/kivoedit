"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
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
      <div className="relative aspect-[9/16] overflow-hidden rounded-[26px] border-[5px] border-white bg-night-4 shadow-[0_24px_50px_-26px_rgb(12_12_12/0.45),0_0_0_1px_rgb(12_12_12/0.06)] transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-2 group-hover:shadow-[0_34px_60px_-28px_rgb(12_12_12/0.5),0_0_0_1px_rgb(12_12_12/0.08)]">
        <video
          ref={ref}
          src={armed ? item.src : undefined}
          poster={item.poster}
          muted={!sound}
          loop
          playsInline
          preload="none"
          draggable={false}
          className="pointer-events-none absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-[1.04]"
        />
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
        <Link
          href={item.href}
          tabIndex={tab}
          draggable={false}
          className="mt-2 inline-flex items-center gap-1 text-[14px] font-semibold text-snow underline decoration-edge-2 underline-offset-4 transition hover:decoration-snow"
        >
          Make one like this <IconArrowRight className="size-3.5" />
        </Link>
      </figcaption>
    </figure>
  );
}

const SPEED = 36; // px per second: slow enough to watch, fast enough to feel alive
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * A row of real edits that drifts on its own, endlessly. It pauses while you hover it, drag it, or play one with
 * sound; the arrows and a drag move it by hand, then it carries on. Off screen (or with motion turned off) it rests.
 */
export function ShowcaseClient({ items }: { items: ShowcaseItem[] }) {
  const viewport = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [sound, setSound] = useState<string | null>(null);
  const motionPaused = useMotionPaused();
  const state = useRef({ pos: 0, hover: false, drag: null as null | { x: number; pos: number; moved: boolean }, idleUntil: 0, inView: false, glide: null as null | { from: number; to: number; t0: number } });
  const soundRef = useRef<string | null>(null);
  const motionRef = useRef(motionPaused);
  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);
  useEffect(() => {
    motionRef.current = motionPaused;
  }, [motionPaused]);

  useEffect(() => {
    const vp = viewport.current;
    const el = strip.current;
    if (!vp || !el) return;
    const io = new IntersectionObserver(([e]) => (state.current.inView = Boolean(e?.isIntersecting)), { threshold: 0.05 });
    io.observe(vp);
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const s = state.current;
      const dt = Math.min(64, now - last);
      last = now;
      const half = el.scrollWidth / 2; // one full set of cards (the strip holds two)
      if (s.glide) {
        const t = Math.min(1, (now - s.glide.t0) / 520);
        s.pos = s.glide.from + (s.glide.to - s.glide.from) * easeOut(t);
        if (t >= 1) s.glide = null;
      } else if (!s.drag && !s.hover && !soundRef.current && !motionRef.current && s.inView && now > s.idleUntil) {
        s.pos += (SPEED * dt) / 1000;
      }
      if (half > 0) {
        if (s.pos >= half) {
          s.pos -= half;
          if (s.glide) (s.glide.from -= half), (s.glide.to -= half);
        }
        if (s.pos < 0) {
          s.pos += half;
          if (s.glide) (s.glide.from += half), (s.glide.to += half);
        }
      }
      el.style.transform = `translate3d(${-s.pos}px,0,0)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  const step = (dir: 1 | -1) => {
    const s = state.current;
    const card = strip.current?.firstElementChild?.getBoundingClientRect().width ?? 260;
    s.glide = { from: s.pos, to: s.pos + dir * (card + 20) * 2, t0: performance.now() };
    s.idleUntil = performance.now() + 2600;
  };
  const down = (e: ReactPointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    state.current.drag = { x: e.clientX, pos: state.current.pos, moved: false };
    state.current.glide = null;
  };
  const move = (e: ReactPointerEvent) => {
    const d = state.current.drag;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 6 && !d.moved) {
      d.moved = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (d.moved) state.current.pos = d.pos - dx;
  };
  const up = () => {
    if (state.current.drag?.moved) state.current.idleUntil = performance.now() + 1800;
    state.current.drag = null;
  };

  const set = (copy: number) =>
    items.map((it) => {
      const key = `${copy}:${it.id}`;
      return <Clip key={key} item={it} copy={copy > 0} sound={sound === key} onSound={() => setSound((s) => (s === key ? null : key))} />;
    });

  return (
    <div className="relative">
      <div className="mx-auto mb-6 flex max-w-[1180px] justify-end gap-2 px-5">
        {[-1, 1].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => step(d as 1 | -1)}
            aria-label={d === -1 ? "Previous videos" : "Next videos"}
            className="glass-dark flex size-11 items-center justify-center rounded-full border border-edge bg-white text-snow shadow-soft"
          >
            <IconChevronLeft className={cx("size-5", d === 1 && "rotate-180")} />
          </button>
        ))}
      </div>
      <div
        ref={viewport}
        className="showcase-fade cursor-grab touch-pan-y overflow-hidden pb-6 active:cursor-grabbing"
        onPointerEnter={(e) => e.pointerType === "mouse" && (state.current.hover = true)}
        onPointerLeave={() => {
          state.current.hover = false;
          up();
        }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClickCapture={(e) => {
          // A drag that ends over a link or button shouldn't click it.
          if (state.current.drag?.moved) e.preventDefault();
        }}
      >
        <div ref={strip} className="flex w-max gap-5 pl-5 will-change-transform sm:pl-[max(20px,calc((100vw-1180px)/2+20px))]">
          {set(0)}
          {set(1)}
        </div>
      </div>
    </div>
  );
}
