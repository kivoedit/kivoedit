"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useMotionPaused } from "@/lib/motion";
import { cx } from "../ui";

/**
 * Counts up to `value` once it scrolls into view, easing out. Instant when motion is paused or reduced.
 * `delay` and `duration` (ms) let a row of numbers start one after another.
 *
 * The server renders the real number, so search engines, link previews and anyone whose script hasn't loaded yet read
 * "9 styles", never "0". The count-up only starts from 0 in the browser, before the first paint, while the number is
 * still hidden by its row's entrance (.anim / [data-reveal]).
 */
export function CountUp({ value, className, delay = 0, duration = 1600 }: { value: number; className?: string; delay?: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const paused = useMotionPaused();
  const [shown, setShown] = useState(value);
  const animate = useRef(false);
  useLayoutEffect(() => {
    // A slow phone that hydrates after the number is already on screen keeps it: no jump back to 0.
    const r = ref.current?.getBoundingClientRect();
    const late = Boolean(r && r.bottom > 0 && r.top < window.innerHeight && performance.now() > 1200);
    animate.current = !paused && !late && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setShown(animate.current ? 0 : value);
  }, [paused, value]);
  useEffect(() => {
    const el = ref.current;
    if (!el || !animate.current) return;
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now() + delay;
        const tick = (t: number) => {
          const k = Math.min(1, Math.max(0, (t - t0) / duration));
          setShown(Math.round(value * (1 - Math.pow(1 - k, 3))));
          if (k < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, paused, delay, duration]);
  return (
    <span ref={ref} className={cx("tabular-nums", className)}>
      {shown.toLocaleString("en-US")}
    </span>
  );
}
