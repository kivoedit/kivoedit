"use client";

import { useEffect } from "react";

/**
 * The studio's 3D tilt: any element with `data-tilt` leans toward the pointer, with a soft light following it
 * (app/globals.css, [data-tilt]). One pointer listener for the whole page and at most one style write per frame,
 * on transform-only custom properties, so it stays smooth on slow machines. Mouse and trackpad only (no tilt on
 * touch), and off for reduced motion, the lite tier and paused motion.
 */
export function Tilt({ max = 7 }: { max?: number }) {
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const html = document.documentElement;
    let active: HTMLElement | null = null;
    let frame = 0;
    let last: PointerEvent | null = null;

    const reset = (el: HTMLElement) => {
      el.classList.remove("is-tilting");
      el.style.removeProperty("--rx");
      el.style.removeProperty("--ry");
    };
    const paint = () => {
      frame = 0;
      const e = last;
      if (!e) return;
      if (html.dataset.tier === "lite" || html.dataset.motion === "paused") return;
      const el = (e.target as Element | null)?.closest?.<HTMLElement>("[data-tilt]") ?? null;
      if (active && active !== el) reset(active);
      active = el;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      const k = Number(el.dataset.tilt) || max;
      el.classList.add("is-tilting");
      el.style.setProperty("--ry", `${((x - 0.5) * 2 * k).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${((0.5 - y) * 2 * k).toFixed(2)}deg`);
      el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
    };
    const onMove = (e: PointerEvent) => {
      last = e;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const onLeave = () => {
      if (active) reset(active);
      active = null;
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      if (active) reset(active);
    };
  }, [max]);
  return null;
}
