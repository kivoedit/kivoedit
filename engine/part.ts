import { z } from "zod";
import { followShots } from "./timeline";
import { shotDuration, type EDL, type Graphic, type ManualEdit, type Shot } from "./types";

/**
 * A part of an edit that a change is limited to: its shots `from`..`to`, numbered from 1 as the timeline shows them.
 * Pure, for the editor and the server alike.
 */
export const PartSchema = z
  .object({ from: z.number().int().min(1).max(300), to: z.number().int().min(1).max(300) })
  .refine((p) => p.to >= p.from, "A part ends on or after the shot it starts on.");
export type Part = z.infer<typeof PartSchema>;

/** "shot 3" or "shots 2–4". */
export const partLabel = (p: Part) => (p.from === p.to ? `shot ${p.from}` : `shots ${p.from}–${p.to}`);

/** How a change to part of the edit reads in the chat and the version list: "Shots 2–4: make it calmer". */
export function partRequest(p: Part, instruction: string): string {
  const label = partLabel(p);
  return `${label.charAt(0).toUpperCase()}${label.slice(1)}: ${instruction}`;
}

/** Where the part sits on the timeline, from each shot's time on screen (seconds). */
export function partSpan(durations: readonly number[], p: Part): { start: number; end: number } {
  const start = durations.slice(0, p.from - 1).reduce((a, b) => a + b, 0);
  return { start, end: start + durations.slice(p.from - 1, p.to).reduce((a, b) => a + b, 0) };
}

/** Text that belongs to the part: it starts there (a progress bar spans the whole video and belongs to none). */
export function inPart(g: Pick<Graphic, "type" | "start">, span: { start: number; end: number }): boolean {
  return g.type !== "progress" && g.start >= span.start - 1e-3 && g.start < span.end - 1e-3;
}

/**
 * The edit with the part's shots replaced and everything else as it was. Text outside the part stays on its footage
 * (text after the part moves with it when the part's length changes). `graphics`: the part's new text, in seconds from
 * the start of the part; null leaves all text to follow its footage (text on footage that was cut goes with it).
 */
export function replacePart(previous: Pick<EDL, "shots" | "graphics">, p: Part, shots: Shot[], graphics: Graphic[] | null): Pick<ManualEdit, "shots" | "graphics"> {
  const next = [...previous.shots.slice(0, p.from - 1), ...shots, ...previous.shots.slice(p.to)];
  if (!graphics) return { shots: next };
  const span = partSpan(previous.shots.map(shotDuration), p);
  const outside = followShots(
    (previous.graphics ?? []).filter((g) => !inPart(g, span)),
    previous.shots,
    next,
  );
  const len = shots.reduce((a, s) => a + shotDuration(s), 0);
  const r3 = (n: number) => Math.round(n * 1000) / 1000;
  const placed = graphics
    .map((g) => {
      const start = Math.max(0, Math.min(g.start, len));
      return { ...g, start: r3(span.start + start), end: r3(span.start + Math.min(Math.max(g.end, start), len)) };
    })
    .filter((g) => g.end - g.start >= 0.3);
  return { shots: next, graphics: [...outside, ...placed].sort((a, b) => a.start - b.start).slice(0, 40) };
}
