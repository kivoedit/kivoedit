"use client";
import { motion, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { useRef, type ReactNode } from "react";
import { useMotionPaused } from "@/lib/motion";
import { cx } from "../ui";

/**
 * Motion primitives on motion/react (the library Ref 03 is written in). Entrances elsewhere stay on the light CSS
 * `data-reveal` system; these are for what CSS can't do everywhere: scroll-linked transforms (useScroll/useTransform)
 * and spring physics. Reduced motion and the site's pause switch turn every one of them off.
 */

function useStill() {
  const reduce = useReducedMotion();
  const paused = useMotionPaused();
  return Boolean(reduce || paused);
}

/**
 * Ref 03's testimonial reveal, exactly: useScroll({ target, offset: ["start end", "end center"] }); each word owns
 * [i/total, (i+1)/total] and maps opacity 0.2 → 1 and colour from design.md muted to ink (white on dark).
 */
export function WordReveal({ text, className, dark, accent }: { text: string; className?: string; dark?: boolean; accent?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const still = useStill();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end center"] });
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <span ref={ref} className={cx("flex flex-wrap", className)}>
      {words.map((w, i) => (
        <Word key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} still={still} dark={dark} accent={accent !== undefined && w.replace(/[.,!?]/g, "") === accent}>
          {w}
        </Word>
      ))}
    </span>
  );
}

function Word({ children, progress, range, still, dark, accent }: { children: string; progress: MotionValue<number>; range: [number, number]; still: boolean; dark?: boolean; accent?: boolean }) {
  const opacity = useTransform(progress, range, [0.2, 1]);
  const color = useTransform(progress, range, dark ? ["#595959", "#ffffff"] : ["#d5d9df", "#0c0c0c"]);
  return (
    <motion.span style={still ? undefined : { opacity, color }} className={cx("mr-[0.28em] inline-block", accent && "accent")}>
      {children}
    </motion.span>
  );
}

/**
 * Ref 03's hero scroll: the content group rises 0 → -200px and fades out over the first half of its section's scroll
 * (offset ["start start", "end start"]); `depth` layers (the product) climb faster, 0 → -250px.
 */
export function ScrollLift({ children, className, distance = -200, fade = true }: { children: ReactNode; className?: string; distance?: number; fade?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const still = useStill();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, distance]);
  const opacity = useTransform(scrollYProgress, [0, 0.5], [1, 0]);
  return (
    <motion.div ref={ref} style={still ? undefined : { y, opacity: fade ? opacity : 1 }} className={className}>
      {children}
    </motion.div>
  );
}

/** A layer that drifts with the scroll while its block crosses the viewport (y from → to, in px). */
export function Parallax({ children, className, from = 60, to = -60 }: { children: ReactNode; className?: string; from?: number; to?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const still = useStill();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const raw = useTransform(scrollYProgress, [0, 1], [from, to]);
  const y = useSpring(raw, { stiffness: 120, damping: 30, mass: 0.4 });
  return (
    <motion.div ref={ref} style={still ? undefined : { y }} className={className}>
      {children}
    </motion.div>
  );
}

/** Spring tilt toward the pointer (cards, phones). Off on touch-only devices and for reduced motion. */
export function Tilt({ children, className, max = 8 }: { children: ReactNode; className?: string; max?: number }) {
  const still = useStill();
  const rx = useSpring(0, { stiffness: 200, damping: 20 });
  const ry = useSpring(0, { stiffness: 200, damping: 20 });
  return (
    <motion.div
      className={cx("[transform-style:preserve-3d]", className)}
      style={still ? undefined : { rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onPointerMove={(e) => {
        if (still || e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        ry.set(((e.clientX - r.left) / r.width - 0.5) * max * 2);
        rx.set(-((e.clientY - r.top) / r.height - 0.5) * max * 2);
      }}
      onPointerLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}
