import type { CalculateMetadataFunction } from "remotion";
import { lookPage, pageReady } from "./DesignFrame";
import type { MeasureProps, MeasureResult } from "./types";

/**
 * Runs in the renderer's browser before any look drawing is captured (engine/remotion-render.ts): each drawing is laid
 * out once, at its real size, to find the rows it uses (window.__bounds) and the frames that differ from the one before
 * (window.__frame returns a short key of what it drew; the same key means the same picture).
 */
export const measureLooks: CalculateMetadataFunction<MeasureProps> = async ({ props }) => {
  const results: MeasureResult[] = new Array(props.jobs.length);
  const byLook = new Map<string, number[]>();
  props.jobs.forEach((j, i) => byLook.set(j.look, [...(byLook.get(j.look) ?? []), i]));
  for (const [look, idx] of byLook) {
    const f = document.createElement("iframe");
    Object.assign(f.style, { position: "fixed", left: "0", top: "0", border: "0", visibility: "hidden", colorScheme: "normal" });
    const loaded = new Promise<void>((resolve, reject) => {
      f.addEventListener("load", () => resolve(), { once: true });
      f.addEventListener("error", () => reject(new Error(`the ${look} look's page didn't load`)), { once: true });
    });
    f.srcdoc = lookPage(look);
    document.body.appendChild(f);
    try {
      await loaded;
      const win = await pageReady(f);
      for (const i of idx) {
        const job = props.jobs[i]!;
        f.style.width = `${job.width}px`;
        f.style.height = `${job.height}px`;
        win.__init!(job.data);
        const b = job.band ? (win.__bounds?.() ?? null) : null;
        const changing: number[] = [];
        let last: string | null = null;
        for (let k = 0; k < job.frames; k++) {
          const key = win.__frame!(k / job.fps);
          const s = typeof key === "string" ? key : null;
          if (k === 0 || s === null || s !== last) changing.push(k);
          last = s;
        }
        results[i] = { y: b?.y ?? 0, h: b?.h ?? job.height, changing };
      }
    } finally {
      f.remove();
    }
  }
  return { props: { ...props, results }, width: 2, height: 2, fps: 1, durationInFrames: 1 };
};
