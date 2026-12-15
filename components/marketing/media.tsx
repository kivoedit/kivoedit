"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useMotionPaused } from "@/lib/motion";
import { cx } from "../ui";

/**
 * Videos load only when they scroll into view, play only while visible, and stay still while motion is paused (it
 * starts paused for reduced-motion and Save-Data visitors), so pages stay light.
 */
export { clipById } from "./showcase-data";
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
      // The poster painted underneath as well: browsers can drop a video's poster while its first frame loads (slow
      // phones, background tabs), and the card must never flash blank.
      style={{ backgroundImage: `url(${clip.poster})`, backgroundSize: "cover", backgroundPosition: "center", ...style }}
    />
  );
}
