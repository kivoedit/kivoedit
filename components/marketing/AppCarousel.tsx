"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useMotionPaused } from "@/lib/motion";
import { cx } from "../ui";
import { APP_LOGOS, type AppLogo } from "./app-logos";

/** Apps with real setup steps in the app (Connections page). Order matters: the first frame is Perplexity · ChatGPT · Gemini. */
export const APPS: Array<{ name: string; logo: AppLogo; color: string }> = [
  { name: "ChatGPT", logo: "openai", color: "#ffffff" },
  { name: "Perplexity", logo: "perplexity", color: "#22b8cd" },
  { name: "Claude", logo: "claude", color: "#d97757" },
  { name: "Cursor", logo: "cursor", color: "#ffffff" },
  { name: "Codex", logo: "openai", color: "#ffffff" },
  { name: "Windsurf", logo: "windsurf", color: "#ffffff" },
  { name: "GitHub Copilot", logo: "copilot", color: "#ffffff" },
  { name: "Any MCP app", logo: "mcp", color: "#ffffff" },
  { name: "Gemini CLI", logo: "gemini", color: "#3b9bf5" },
];

/** One step every 1.5s: about 0.8s of movement, then a hold. */
const PERIOD_MS = 1500;
const MOVE_MS = 800;
const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";

type Slot = "center" | "left" | "right" | "back";
/** x is in card widths. The side cards sit shoulder to shoulder with the front card; the rest wait behind it. */
const SLOTS: Record<Slot, { x: number; scale: number; z: number; dim: number }> = {
  center: { x: 0, scale: 1, z: 30, dim: 0 },
  left: { x: -0.874, scale: 0.762, z: 20, dim: 0.5 },
  right: { x: 0.874, scale: 0.762, z: 20, dim: 0.5 },
  back: { x: 0, scale: 0.7, z: 10, dim: 0.8 },
};

/** The next app waits on the left, the previous one rests on the right, everything else hides behind the front card. */
const slotOf = (i: number, active: number, n: number): Slot => {
  const d = (i - active + n) % n;
  return d === 0 ? "center" : d === 1 ? "left" : d === n - 1 ? "right" : "back";
};

/**
 * Three-card stack of the AI apps that can drive EditMax. Each step every card moves one place to the right:
 * left → front → right → behind the stack → left again. It rests under the pointer, on keyboard focus, off screen,
 * with the site-wide "pause animations" switch, and under reduced motion. Side cards, arrow keys and swipes step it by hand.
 */
export function AppCarousel() {
  const n = APPS.length;
  const [active, setActive] = useState(0);
  const [hold, setHold] = useState(false);
  const [visible, setVisible] = useState(false);
  const globalPause = useMotionPaused();
  const root = useRef<HTMLDivElement>(null);
  const timer = useRef<number | null>(null);
  const drag = useRef<number | null>(null);

  const go = useCallback((d: number) => setActive((a) => (a + d + n) % n), [n]);

  // Only rotate while on screen.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(Boolean(e?.isIntersecting)), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (hold || !visible || globalPause || reduced) return;
    timer.current = window.setInterval(() => go(1), PERIOD_MS);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
      timer.current = null;
    };
  }, [hold, visible, globalPause, go]);

  return (
    <div
      ref={root}
      role="region"
      aria-roledescription="carousel"
      aria-label="AI apps that work with EditMax"
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onFocusCapture={() => setHold(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setHold(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") (e.preventDefault(), go(1));
        if (e.key === "ArrowLeft") (e.preventDefault(), go(-1));
      }}
    >
      <p className="sr-only">Works with {APPS.map((a) => a.name).join(", ")}.</p>
      <div
        className="relative mx-auto h-[calc(var(--w)*1.352+32px)] max-w-3xl touch-pan-y select-none"
        style={{ "--w": "clamp(120px, 26vw, 232px)" } as CSSProperties}
        onPointerDown={(e) => (drag.current = e.clientX)}
        onPointerUp={(e) => {
          if (drag.current === null) return;
          const dx = e.clientX - drag.current;
          drag.current = null;
          if (Math.abs(dx) > 40) go(dx > 0 ? 1 : -1);
        }}
      >
        {APPS.map((a, i) => {
          const slot = slotOf(i, active, n);
          const s = SLOTS[slot];
          const side = slot === "left" || slot === "right";
          return (
            <button
              key={a.name}
              type="button"
              tabIndex={side ? 0 : -1}
              aria-hidden={slot === "back"}
              aria-current={slot === "center" ? "true" : undefined}
              aria-label={slot === "center" ? a.name : `Show ${a.name}`}
              onClick={() => side && go(slot === "left" ? 1 : -1)}
              style={{
                transform: `translate(-50%, -50%) translateX(calc(var(--w) * ${s.x})) scale(${s.scale})`,
                zIndex: s.z,
                transition: `transform ${MOVE_MS}ms ${EASE}, z-index ${MOVE_MS}ms ${EASE}`,
              }}
              className={cx(
                "absolute left-1/2 top-1/2 flex h-[calc(var(--w)*1.352)] w-[var(--w)] flex-col items-center overflow-hidden rounded-[calc(var(--w)*0.075)] border border-edge bg-white pt-[calc(var(--w)*0.2)] shadow-[0_24px_48px_-26px_rgb(12_12_12/0.35)] outline-none will-change-transform focus-visible:ring-2 focus-visible:ring-snow",
                side ? "cursor-pointer" : "pointer-events-none cursor-default",
              )}
            >
              <svg viewBox="0 0 24 24" aria-hidden className="size-[calc(var(--w)*0.5)] shrink-0" fill="#0c0c0c">
                <path d={APP_LOGOS[a.logo]} />
              </svg>
              <span className="font-label mt-[calc(var(--w)*0.22)] whitespace-nowrap text-[calc(var(--w)*0.1)] font-semibold leading-none tracking-[-0.01em] text-snow">{a.name}</span>
              {/* Cards that are not in front sit in shadow. */}
              <span aria-hidden className="absolute inset-0 bg-white" style={{ opacity: s.dim * 0.75, transition: `opacity ${MOVE_MS}ms ${EASE}` }} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
