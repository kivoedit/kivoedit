import type { Progress } from "@/engine/pipeline";
import { mergeStep, stepTimer, type JobFacts, type JobStep, type Tick } from "@/engine/steps";
import { updateJob, type JobUpdate } from "@/lib/jobs";

/**
 * A running job's record for the status screen: its stage, message and progress, its steps (engine/steps.ts) and the
 * facts its time depends on. Writes go out at most once a second, each with the latest of everything (they double as
 * the job's heartbeat); a new stage goes out at once. `close` writes what is left before the job is finished.
 */
export class JobRecord {
  private readonly steps: JobStep[] = [];
  private pending: JobUpdate = {};
  private timer: NodeJS.Timeout | null = null;
  private writing: Promise<void> = Promise.resolve();
  private last = 0;
  private stage = "";
  private closed = false;
  /** The take being made (Generate can make several): steps after the first take's carry it. */
  take = 0;

  constructor(private readonly jobId: string) {}

  /** For a take's progress reports, inside its share of the whole job. */
  progress(span: [number, number] = [0, 1]): (p: Progress) => void {
    return (p) => this.say(p.stage, p.message, span[0] + (span[1] - span[0]) * p.pct);
  }

  /** What the job is doing, in a few words, and how far along it is (0..1). */
  say(stage: string, message: string, progress: number): void {
    const moved = stage !== this.stage;
    this.stage = stage;
    this.set({ stage, message, progress }, moved);
  }

  /** A step started, moved or ended (the engine's onStep). */
  readonly step = (s: JobStep): void => {
    if (this.closed) return;
    mergeStep(this.steps, this.take ? { ...s, take: this.take } : s);
    this.set({}, false);
  };

  /** What the job's time depends on (the engine's onFacts). Only the first take's: the estimates pair them with its steps. */
  readonly facts = (f: JobFacts): void => {
    if (this.take) return;
    const fields: JobUpdate = {};
    if (f.inputSeconds !== undefined) fields.inputSeconds = f.inputSeconds;
    if (f.outputSeconds !== undefined) fields.outputSeconds = f.outputSeconds;
    if (f.profile) fields.profile = f.profile;
    this.set(fields, true);
  };

  /** Time one of the worker's own steps (fetching clips, studying a reference, saving the version). */
  time<T>(name: string, fn: (tick: Tick) => Promise<T>): Promise<T> {
    return stepTimer({}, this.step)(name, fn);
  }

  /** Write what is left, then take nothing more (the job is about to be marked done or failed). */
  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    await this.write();
  }

  private set(fields: JobUpdate, now: boolean): void {
    if (this.closed) return;
    Object.assign(this.pending, fields);
    if (this.timer && !now) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.write(), now ? 0 : Math.max(0, this.last + 1000 - Date.now()));
  }

  private write(): Promise<void> {
    this.timer = null;
    this.last = Date.now();
    const fields: JobUpdate = { ...this.pending, ...(this.steps.length ? { steps: this.steps.map((s) => ({ ...s })) } : {}) };
    this.pending = {};
    this.writing = this.writing.then(() => updateJob(this.jobId, fields)).catch(() => undefined);
    return this.writing;
  }
}
