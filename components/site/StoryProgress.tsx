"use client";

import { useEffect, useRef } from "react";

/**
 * For browsers without scroll-driven animations: sets --p (0 to 1) on the story section while it scrolls by, at most
 * once a frame and only while it's near the screen. Matches the CSS timeline in app/globals.css (.story): the words
 * light up between 30% and 63% of the section's pass across the screen, while the sentence is pinned.
 */
export function StoryProgress() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const section = ref.current?.parentElement;
    if (!section || CSS.supports("animation-timeline: view()") || document.documentElement.dataset.tier === "lite") return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = section.getBoundingClientRect();
      const cover = (window.innerHeight - r.top) / (r.height + window.innerHeight);
      section.style.setProperty("--p", Math.min(1, Math.max(0, (cover - 0.3) / 0.3)).toFixed(3));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) {
        window.addEventListener("scroll", onScroll, { passive: true });
        update();
      } else window.removeEventListener("scroll", onScroll);
    });
    io.observe(section);
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return <span ref={ref} hidden />;
}
