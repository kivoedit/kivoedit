import { AbsoluteFill, useCurrentFrame } from "remotion";
import { DesignFrame } from "./DesignFrame";
import { Graphic } from "./graphics/Graphic";
import type { BatchProps, LayerContent } from "./types";

/** One layer at moment `t` (seconds since it starts), at the edit's full size. */
export function Layer({ content, t, width, height }: { content: LayerContent; t: number; width: number; height: number }) {
  if (content.comp === "design") return <DesignFrame key={`look:${content.look}`} look={content.look} data={content.data} t={t} width={width} height={height} />;
  return <Graphic spec={content.spec} t={t} />;
}

/**
 * The worker's batch (engine/remotion-render.ts): many drawings rendered in one pass, one captured frame each. Each
 * composition frame is one drawing at one moment (held frames are never captured twice), shifted up so the rows it
 * uses start at the top: the composition is only as tall as the tallest of them, which is what keeps capturing cheap.
 */
export function Layers({ jobs, frames }: BatchProps) {
  const frame = useCurrentFrame();
  const [j, t] = frames[Math.min(frame, frames.length - 1)] ?? [0, 0];
  const job = jobs[j];
  if (!job) return null;
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 0, top: -job.y, width: job.width, height: job.height }}>
        <Layer content={job.content} t={t} width={job.width} height={job.height} />
      </div>
    </AbsoluteFill>
  );
}
