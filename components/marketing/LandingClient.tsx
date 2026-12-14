"use client";
import { useEffect, useRef, useState } from "react";
import { useMotionPaused } from "@/lib/motion";
import { cx } from "../ui";

/**
 * Counts up to `value` once it scrolls into view, easing out. Instant when motion is paused or reduced.
 * `delay` and `duration` (ms) let a row of numbers start one after another.
 */
export function CountUp({ value, className, delay = 0, duration = 1600 }: { value: number; className?: string; delay?: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const paused = useMotionPaused();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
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
