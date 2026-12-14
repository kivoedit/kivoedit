"use client";
import { useEffect } from "react";

/**
 * Scroll reveal for anything marked data-reveal (optional --d delay). Adds .reveal-ready to <html> only once it runs,
 * so without JS nothing is ever hidden; reduced-motion users get everything instantly (see globals.css).
 */
export function Reveal() {
  useEffect(() => {
    const root = document.documentElement;
    const els = () => document.querySelectorAll<HTMLElement>("[data-reveal]:not(.is-in)");
    // Very old browsers: never hide anything.
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    root.classList.add("reveal-ready");
    els().forEach((el) => io.observe(el));
    // Sections that stream in later (Suspense) get picked up too.
    const mo = new MutationObserver(() => els().forEach((el) => io.observe(el)));
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);
  return null;
}
