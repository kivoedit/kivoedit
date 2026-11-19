"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useMotionPaused } from "@/lib/motion";
import { cx } from "../ui";

/**
 * Videos load only when they scroll into view, play only while visible, and stop with "Pause animations"
 * (which starts on for reduced-motion and Save-Data visitors), so pages stay light.
 */
export { SHOWCASE, clipFor, clipById, type ShowcaseClip } from "./showcase-data";
import type { ShowcaseClip } from "./showcase-data";

export function ShowcaseVideo({ clip, className, style }: { clip: Pick<ShowcaseClip, "src" | "poster">; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const [armed, setArmed] = useState(false);
  const paused = useMotionPaused();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        setVisible(Boolean(e?.isIntersecting));
        if (e?.isIntersecting) setArmed(true);
      },
      { rootMargin: "120px 0px", threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || !armed) return;
    if (visible && !paused) void el.play().catch(() => undefined);
    else el.pause();
  }, [visible, paused, armed]);

  return (
    <video
      ref={ref}
      src={armed ? clip.src : undefined}
      poster={clip.poster}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden
      tabIndex={-1}
      className={cx("absolute inset-0 size-full object-cover", className)}
      style={style}
    />
  );
}
