"use client";
import { useEffect, useRef, useState } from "react";
import { useMotionPaused } from "@/lib/motion";
import { cx } from "../ui";
import { FAQ } from "./faq";

/**
 * Counts up to `value` once it scrolls into view, easing out (Ref 01's stats). Instant when motion is paused or reduced.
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

const TABS: Array<{ id: string; label: string; groups: string[] }> = [
  { id: "edits", label: "The edits", groups: ["Product"] },
  { id: "ai", label: "Your AI", groups: ["Connect your AI"] },
  { id: "billing", label: "Billing & privacy", groups: ["Plans & billing", "Privacy"] },
];

/** FAQ in three tabs, one open answer at a time. */
export function FaqTabs() {
  const [tab, setTab] = useState(TABS[0]!.id);
  const groups = TABS.find((t) => t.id === tab)?.groups ?? [];
  const items = FAQ.filter((f) => groups.includes(f.group));
  return (
    <div>
      <div role="tablist" aria-label="Questions about" className="inline-flex flex-wrap rounded-full border border-edge bg-night-3 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === tab}
            onClick={() => setTab(t.id)}
            className={cx("h-9 rounded-full px-4 text-[14px] font-semibold transition", t.id === tab ? "bg-white text-ink" : "text-fog hover:text-snow")}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="mt-6 divide-y divide-edge overflow-hidden rounded-[24px] border border-edge bg-night-2">
        {items.map((f) => (
          <details key={f.q} name="faq" className="group px-5 py-5 transition open:bg-night-3/60 sm:px-6">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[16.5px] font-bold text-snow">
              {f.q}
              <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-night-3 text-[20px] font-light text-fog transition group-open:rotate-45 group-open:bg-snow group-open:text-white">
                +
              </span>
            </summary>
            <p className="mt-3 max-w-2xl pr-10 text-[15px] leading-relaxed text-fog">{f.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
