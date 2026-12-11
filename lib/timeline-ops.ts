import { applyOps as applyTimelineOps, TimelineOpError } from "@/engine/timeline-ops";
import { HttpError } from "./http-error";

/**
 * Precise timeline operations for agents (MCP). They're made in engine/timeline-ops.ts, which KivoEdit's own AI editor
 * uses too; here an operation that can't be done becomes a 400 whose message the MCP server shows.
 */
export { describeTimeline, shotSpans, TIMELINE_OPS, TimelineOpSchema, TimelineOpsSchema, type TimelineOp } from "@/engine/timeline-ops";

export function applyOps(...args: Parameters<typeof applyTimelineOps>): ReturnType<typeof applyTimelineOps> {
  try {
    return applyTimelineOps(...args);
  } catch (e) {
    throw e instanceof TimelineOpError ? new HttpError(400, e.message) : e;
  }
}
