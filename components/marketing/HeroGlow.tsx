"use client";
import { useEffect, useRef } from "react";

/**
 * Subtle vgpu (Vercel WebGPU) hero glow INSIDE the original hero panel — layout/look
 * structure unchanged. The CSS .hero-glow gradient underneath is the fallback and
 * stays visible whenever WebGPU is unavailable, motion is reduced, the viewport is
 * small, or anything fails. vgpu is dynamically imported after mount (client-only,
 * out of the critical bundle); canvas is pointer-events-none, DPR capped at 1.5,
 * loop stops when offscreen/hidden/unmounted.
 */
export function HeroGlow() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (!("gpu" in navigator)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.innerWidth < 768) return;
    const conn = (navigator as { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;

    let disposed = false;
    let stop: (() => void) | undefined;

    void (async () => {
      try {
        const [{ clock, effect, frameLoop, init, surface }, shader] = await Promise.all([
          import("vgpu"),
          import("./hero-glow.wgsl"),
        ]);
        if (disposed) return;
        const gpu = await init();
        if (disposed) return gpu.dispose();
        const canvasSurface = surface(gpu, canvas, { dpr: [1, 1.5] });
        const glow = effect(gpu, shader.default, {
          label: "hero-glow",
          set: { params: { time: 0, texel: canvasSurface.texelSize } },
        });
        canvasSurface.onResize(() => glow.set({ params: { texel: canvasSurface.texelSize } }));
        const time = clock(gpu);
        const loop = frameLoop(gpu, (frame) => {
          glow.set({ params: { time: time.time } });
          frame.pass(canvasSurface, glow);
        });
        canvas.style.opacity = "1";
        const io = new IntersectionObserver(
          (entries) => {
            if (!entries[0]?.isIntersecting) loop.stop();
          },
          { threshold: 0 },
        );
        io.observe(canvas);
        const onVis = () => {
          if (document.hidden) loop.stop();
        };
        document.addEventListener("visibilitychange", onVis);
        stop = () => {
          io.disconnect();
          document.removeEventListener("visibilitychange", onVis);
          loop.stop();
          gpu.dispose();
        };
        if (disposed) stop();
      } catch {
        // CSS .hero-glow fallback remains; never break the hero for a glow.
        canvas.style.opacity = "0";
      }
    })();

    return () => {
      disposed = true;
      stop?.();
    };
  }, []);

  return (
    <>
      <div aria-hidden className="hero-glow" />
      <canvas
        ref={ref}
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full opacity-0 transition-opacity duration-700"
      />
    </>
  );
}
