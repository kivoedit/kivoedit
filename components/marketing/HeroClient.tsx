"use client";
import Link from "next/link";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useMotionPaused } from "@/lib/motion";
import { TRIAL_CTA, TRIAL_HREF } from "@/lib/plans";
import { IconArrowRight, IconMute, IconPlay, IconVolume, IconX } from "../icons";
import { cx } from "../ui";
import { ShowcaseVideo } from "./media";
import { clipById } from "./showcase-data";

/* ---------------- Real edits floating at the hero's sides, fanned out ---------------- */

type Float = { id: string; className: string; rotate: number; depth: number; bob: number };

// Two big edits up top and two smaller ones lower down, on both sides of the headline. Sizes and insets scale from
// tablet (the text column narrows there, see Hero) to desktop, so the cards never touch the words.
const SIDES: Float[] = [
  { id: "party", className: "left-[2%] top-[9%] w-[clamp(92px,13vw,200px)] lg:left-[3%] lg:top-[10%]", rotate: -6, depth: 22, bob: 0 },
  { id: "car-edit", className: "left-[4%] top-[58%] w-[clamp(80px,10vw,156px)] lg:left-[9%] lg:top-[57%]", rotate: 4, depth: 12, bob: 1.6 },
  { id: "gym", className: "right-[2%] top-[8%] w-[clamp(92px,13vw,200px)] lg:right-[3%] lg:top-[9%]", rotate: 6, depth: 20, bob: 0.8 },
  { id: "cooking", className: "right-[4%] top-[57%] w-[clamp(80px,10vw,156px)] lg:right-[9%] lg:top-[56%]", rotate: -4, depth: 10, bob: 2.2 },
];

function FloatingCard({ f, px, py }: { f: Float; px: MotionValue<number>; py: MotionValue<number> }) {
  const clip = clipById(f.id);
  const x = useTransform(px, (v) => v * f.depth);
  const y = useTransform(py, (v) => v * f.depth);
  if (!clip) return null;
  return (
    <motion.div style={{ x, y, rotate: f.rotate }} className={cx("absolute z-[5]", f.className)}>
      <div className="animate-[bob_8s_ease-in-out_infinite]" style={{ animationDelay: `-${f.bob}s` }}>
        <div className="relative aspect-[9/16] overflow-hidden rounded-[20px] border-[5px] border-white bg-night-4 shadow-[0_24px_50px_-24px_rgb(12_12_12/0.35),0_0_0_1px_rgb(12_12_12/0.05)]">
          <ShowcaseVideo clip={clip} />
        </div>
      </div>
    </motion.div>
  );
}

/**
 * Four real KivoEdit edits at the hero's four sides (tablet and up), each at its own depth: they lean toward the
 * pointer (spring-smoothed) and bob slowly. Phones get <HeroFan /> at the top of the hero instead.
 */
export function HeroPhones() {
  const reduce = useReducedMotion();
  const paused = useMotionPaused();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const px = useSpring(rawX, { stiffness: 60, damping: 20, mass: 0.6 });
  const py = useSpring(rawY, { stiffness: 60, damping: 20, mass: 0.6 });

  useEffect(() => {
    if (reduce || paused) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      rawX.set((e.clientX / window.innerWidth - 0.5) * 2);
      rawY.set((e.clientY / window.innerHeight - 0.5) * 2);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduce, paused, rawX, rawY]);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 hidden sm:block">
      {SIDES.map((f) => (
        <FloatingCard key={f.id} f={f} px={px} py={py} />
      ))}
    </div>
  );
}

/** Phones: the same four edits as a small fanned deck at the top of the hero (the sides are too narrow there). */
export function HeroFan() {
  const ids = ["party", "car-edit", "gym", "cooking"] as const;
  return (
    <div aria-hidden className="mb-7 flex justify-center sm:hidden">
      {ids.map((id, k) => {
        const clip = clipById(id);
        const i = k - 1.5;
        return clip ? (
          <div
            key={id}
            className="relative -mx-1.5 aspect-[9/16] w-[21vw] max-w-[88px] overflow-hidden rounded-[14px] border-[3px] border-white bg-night-4 shadow-[0_16px_30px_-16px_rgb(12_12_12/0.4)]"
            style={{ transform: `translateY(${Math.abs(i) > 1 ? 12 : 0}px) rotate(${i * 5}deg)`, zIndex: 10 - Math.round(Math.abs(i)) }}
          >
            <ShowcaseVideo clip={clip} />
          </div>
        ) : null;
      })}
    </div>
  );
}

/* ---------------- The hero's prompt box: describe the edit, and the app opens with it ---------------- */

/** Real briefs KivoEdit handles, shown one after another as the box's hint until the visitor types. */
const BRIEFS = [
  "Cut my podcast into a 30-second reel with captions",
  "Car clips to the beat: fast cuts, speed ramps, a big hook",
  "Talking head: cut the ums and pauses, captions on every word",
  "Gym montage with bold captions and hype music",
  "A calm travel vlog with warm colour and soft music",
];

/**
 * Describe the edit right on the home page. Submitting signs the visitor in (or skips that when they already are) and
 * opens the app's composer with the brief filled in (app/app/page.tsx reads ?prompt=), where they add their clips.
 * An empty box sends the hint on screen. The hint rotates until they type, and holds still for reduced motion.
 */
export function HeroPrompt({ className, style }: { className?: string; style?: CSSProperties }) {
  const [text, setText] = useState("");
  const [hint, setHint] = useState(0);
  const reduce = useReducedMotion();
  const paused = useMotionPaused();
  useEffect(() => {
    if (reduce || paused || text) return;
    const t = window.setInterval(() => setHint((k) => (k + 1) % BRIEFS.length), 3400);
    return () => window.clearInterval(t);
  }, [reduce, paused, text]);
  const go = () => {
    const brief = (text.trim() || BRIEFS[hint]!).slice(0, 1000);
    window.location.assign(`/login?next=${encodeURIComponent(`/app?prompt=${encodeURIComponent(brief)}`)}`);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
      className={cx("hero-prompt group", className)}
      style={style}
    >
      <label htmlFor="hero-brief" className="sr-only">
        Describe your edit
      </label>
      <textarea
        id="hero-brief"
        rows={2}
        value={text}
        maxLength={1000}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            go();
          }
        }}
        placeholder={BRIEFS[hint]}
        className="hero-prompt-input"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 text-[13px] text-faint">
          <span className="flex size-7 items-center justify-center rounded-full bg-surface text-snow ring-1 ring-edge" aria-hidden>
            <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21.4 11.1 12.2 20.3a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5" />
            </svg>
          </span>
          <span>
            Your clips come next<span className="max-sm:hidden"> · up to 30 per video</span>
          </span>
        </span>
        <button type="submit" className="btn btn-primary h-11 gap-2 rounded-full px-5 text-[15px]">
          Make my edit <IconArrowRight className="size-4" />
        </button>
      </div>
    </form>
  );
}

/* ---------------- "See it in action": one raw clip, and what KivoEdit made of it ---------------- */

export function SeeItInAction({ className, style }: { className?: string; style?: CSSProperties }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    trigger.current?.focus();
  }, []);
  return (
    <>
      <button ref={trigger} type="button" onClick={() => setOpen(true)} className={cx("btn btn-white btn-hero group gap-3 pl-3", className)} style={style} aria-haspopup="dialog">
        <span className="flex size-9 items-center justify-center rounded-full bg-deep text-white transition-transform duration-300 group-hover:scale-110">
          <IconPlay className="ml-0.5 size-3.5" fill="currentColor" />
        </span>
        See it in action
      </button>
      {/* Portalled to <body>, so no transformed ancestor can trap it under the header. */}
      {mounted && createPortal(<AnimatePresence>{open && <DemoModal onClose={close} />}</AnimatePresence>, document.body)}
    </>
  );
}

function DemoModal({ onClose }: { onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [sound, setSound] = useState(false);
  const raw = clipById("raw-gym");
  const cut = clipById("gym");

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <motion.div
      className="fixed inset-0 z-[95] flex items-end justify-center bg-white/70 p-0 backdrop-blur-md sm:items-center sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-title"
        className="relative w-full max-w-[820px] overflow-hidden rounded-t-[24px] border border-edge bg-white p-5 shadow-lift sm:rounded-[24px] sm:p-8"
        initial={{ y: 40, scale: 0.97, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: 24, scale: 0.98, opacity: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 28 }}
      >
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 z-10 flex size-10 items-center justify-center rounded-full bg-surface text-fog transition hover:bg-night-4 hover:text-snow">
          <IconX className="size-4" />
        </button>
        <p className="text-[14px] font-semibold text-faint">See it in action</p>
        <h2 id="demo-title" className="mt-2 max-w-lg text-[clamp(24px,2.8vw,32px)] font-semibold leading-[1.15] tracking-[-0.03em] text-snow">
          One raw clip in. A finished reel out.
        </h2>
        <div className="mt-7 grid grid-cols-2 items-center gap-3 sm:grid-cols-[1fr_auto_1fr] sm:gap-6">
          <figure className="text-center">
            <div className="relative mx-auto aspect-[9/16] w-full max-w-[240px] overflow-hidden rounded-[20px] border-4 border-white bg-night-4 shadow-soft ring-1 ring-edge">
              {raw && <video src={raw.src} poster={raw.poster} autoPlay muted loop playsInline className="absolute inset-0 size-full object-cover" />}
            </div>
            <figcaption className="mt-3 text-[14px] text-fog">
              Your raw clip · <b className="font-semibold text-snow">0:37</b>
            </figcaption>
          </figure>
          <span aria-hidden className="hidden size-11 items-center justify-center rounded-full border border-edge bg-white text-snow shadow-soft sm:flex">
            <IconArrowRight className="size-5" />
          </span>
          <figure className="text-center">
            <div className="relative mx-auto aspect-[9/16] w-full max-w-[240px] overflow-hidden rounded-[20px] border-4 border-white bg-night-4 shadow-lift ring-1 ring-edge-2">
              {cut && <video src={cut.src} poster={cut.poster} autoPlay muted={!sound} loop playsInline className="absolute inset-0 size-full object-cover" />}
              <button type="button" onClick={() => setSound((s) => !s)} aria-label={sound ? "Mute" : "Play with sound"} className="chip-glass absolute bottom-2.5 right-2.5 z-10 flex size-9 items-center justify-center rounded-full text-ink">
                {sound ? <IconVolume className="size-4" /> : <IconMute className="size-4" />}
              </button>
            </div>
            <figcaption className="mt-3 text-[14px] text-fog">
              Edited by KivoEdit · <b className="font-semibold text-snow">0:08</b>
            </figcaption>
          </figure>
        </div>
        <div className="mt-7 flex flex-col items-center justify-between gap-3 border-t border-edge pt-6 sm:flex-row">
          <p className="text-[14px] text-fog">Cuts, captions, music and the hook from one prompt. Real footage, real export.</p>
          <Link href={TRIAL_HREF} className="btn btn-primary btn-md w-full sm:w-auto">
            {TRIAL_CTA} <IconArrowRight className="size-4" />
          </Link>
        </div>
      </motion.div>
    </motion.div>
  );
}
