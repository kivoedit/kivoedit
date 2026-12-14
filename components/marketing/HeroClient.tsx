"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { IconArrowRight, IconMute, IconPlay, IconVolume, IconX } from "../icons";
import { cx } from "../ui";
import { clipById } from "./showcase-data";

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
      className="fixed inset-0 z-[95] flex items-end justify-center bg-[#060918]/80 p-0 backdrop-blur-md sm:items-center sm:p-6"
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
        className="studio-vars relative w-full max-w-[820px] overflow-hidden rounded-t-[24px] border border-edge bg-white p-5 shadow-lift sm:rounded-[24px] sm:p-8"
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
            <div className="relative mx-auto aspect-[9/16] w-full max-w-[240px] overflow-hidden rounded-[20px] border-4 border-white/10 bg-night-4 shadow-soft ring-1 ring-edge">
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
            <div className="relative mx-auto aspect-[9/16] w-full max-w-[240px] overflow-hidden rounded-[20px] border-4 border-white/10 bg-night-4 shadow-lift ring-1 ring-edge-2">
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
          <Link href="/login?next=%2Fapp" className="btn btn-primary btn-md w-full sm:w-auto">
            Try it for free <IconArrowRight className="size-4" />
          </Link>
        </div>
      </motion.div>
    </motion.div>
  );
}
