import type { EDL } from "./types";

/**
 * A job's steps as it runs (jobs.steps): the status screen lists them, and the time estimates learn from past ones how
 * long each step takes for so many seconds of video.
 *
 * Each long part of an edit reports through a Report: its steps (named, timed, how far along) and how far along the
 * whole part is. A part names its own steps ("matte"); whoever runs it adds where it sits (`within`: "render.look."),
 * so a key reads like a path. The worker keeps the latest state of every step and writes them with the job's progress.
 */

/** One step: its key, when it started and ended (epoch ms) and, for a step that counts its work, how far along it is. */
export interface JobStep {
  k: string;
  s: number;
  e?: number;
  done?: number;
  total?: number;
  /** What it's doing right now, in a few words (the AI editor's current action: "Cutting pauses"). */
  note?: string;
  /** Ended with an error (the edit may have gone on without it). */
  failed?: true;
  /** Which take it belongs to, after the first (Generate can make several, one after another). */
  take?: number;
}

export interface Report {
  /** A step started, moved or ended: the step as it stands now. */
  onStep?: (step: JobStep) => void;
  /** How far along the whole part is (0..1), and what it is doing in a few words, for the person waiting. */
  onProgress?: (fraction: number, what: string) => void;
}

/** Moves a step along: `done` of `total` (shots, frames, seconds of video). */
export type Tick = (done: number, total: number) => void;

/** Says what a running step is doing right now, for the status screen ("Adding a title"). */
export type Note = (text: string) => void;

/** A step timed by hand, for work that isn't one call: reported now, then moved along and ended. */
export function startStep(name: string, onStep?: Report["onStep"]): { tick: Tick; note: Note; end: (failed?: boolean) => void } {
  const step: JobStep = { k: name, s: Date.now() };
  onStep?.({ ...step });
  return {
    tick: (done, total) => {
      step.done = done;
      step.total = total;
      onStep?.({ ...step });
    },
    note: (text) => {
      if (step.note === text) return;
      step.note = text;
      onStep?.({ ...step });
    },
    end: (failed = false) => {
      step.e = Date.now();
      if (failed) step.failed = true;
      onStep?.({ ...step });
    },
  };
}

/**
 * Times named steps: each one's milliseconds land in `timings` under its name (as before, for the logs), and the step
 * is reported as it starts, moves (the Tick handed to it, and the Note) and ends.
 */
export function stepTimer(timings: Record<string, number>, onStep?: Report["onStep"]) {
  return async <T>(name: string, fn: (tick: Tick, note: Note) => Promise<T>): Promise<T> => {
    const step = startStep(name, onStep);
    const t0 = performance.now();
    let ok = false;
    try {
      const out = await fn(step.tick, step.note);
      ok = true;
      return out;
    } finally {
      timings[name] = Math.round(performance.now() - t0);
      step.end(!ok);
    }
  };
}

/** The steps of a part run inside another, named under it (`prefix` ends with a dot). */
export function within(onStep: Report["onStep"] | undefined, prefix: string): Report["onStep"] {
  return onStep && ((s) => onStep({ ...s, k: prefix + s.k }));
}

/** Keep the latest state of each step: a step is the same one when its key, start and take match. */
export function mergeStep(steps: JobStep[], s: JobStep): void {
  for (let i = steps.length - 1; i >= 0; i--) {
    const x = steps[i]!;
    if (x.k === s.k && x.s === s.s && (x.take ?? 0) === (s.take ?? 0)) {
      steps[i] = s;
      return;
    }
  }
  steps.push(s);
}

/**
 * Shares of a whole, for parts that report how far along they are (0..1): the whole is their weighted mean. A part
 * that was left out has no weight; one that turns out to be cached reports 1 at once, which jumps the bar forward.
 */
export class Shares<K extends string> {
  private readonly at = new Map<K, number>();
  constructor(private readonly weights: Partial<Record<K, number>>) {}

  /** Part `k` is `f` of the way; never moves back. Returns the whole. */
  set(k: K, f: number): number {
    if (this.weights[k] === undefined) return this.whole();
    this.at.set(k, Math.max(this.at.get(k) ?? 0, Math.min(1, Math.max(0, f))));
    return this.whole();
  }

  whole(): number {
    let sum = 0;
    let got = 0;
    for (const [k, w] of Object.entries(this.weights) as Array<[K, number | undefined]>) {
      if (!w) continue;
      sum += w;
      got += w * (this.at.get(k) ?? 0);
    }
    return sum ? got / sum : 0;
  }
}

/** What a job's time depends on: written to the job once known (jobs.input_seconds, output_seconds, profile). */
export interface JobFacts {
  /** All the footage, seconds: the steps before planning take time in proportion to it. */
  inputSeconds?: number;
  /** The planned video, seconds: the render's steps take time in proportion to it. */
  outputSeconds?: number;
  profile?: JobProfile;
}

/** The parts of an edit that change how long it takes to render. */
export interface JobProfile {
  /** The designed look (engine/design.ts), whose cut-out and drawings take most of a render. */
  look: string | null;
  w: number;
  h: number;
  fps: number;
  shots: number;
  broll: number;
  graphics: number;
  /** Beat outline or Clone trail (engine/cutfx.ts): another pass of the person model. */
  cutfx: boolean;
  /** The Character intro's cut-out (engine/intro.ts). */
  intro: boolean;
}

export function jobProfile(edl: EDL): JobProfile {
  return {
    look: edl.design ?? null,
    w: edl.width,
    h: edl.height,
    fps: edl.fps,
    shots: edl.shots.length,
    broll: edl.broll?.length ?? 0,
    graphics: edl.graphics?.length ?? 0,
    cutfx: Boolean(edl.fx?.outline || edl.fx?.clones),
    intro: edl.shots.some((s) => s.intro),
  };
}
