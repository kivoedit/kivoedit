/**
 * Spare-time work: things that make a project's next version faster, which nobody is waiting for. So far, the picture
 * below a version's captions (engine/render.ts), composited once more while its owner watches the version. The worker
 * runs one task at a time while it has no job; a job that comes in stops it, and the task waits for the next free
 * moment. Only the newest few are kept, in memory (a restart forgets them), for an hour at most.
 */

export interface SpareTask {
  /** What the task makes: a task queued under the same key replaces the older one. */
  key: string;
  /** For the log. */
  what: string;
  /** Do the work; stop when `signal` fires (a job came in). */
  run: (signal: AbortSignal) => Promise<void>;
}

const KEEP = 3;
const MAX_AGE_MS = 60 * 60_000;
type Queued = SpareTask & { at: number };
/** Newest first. */
const queue: Queued[] = [];
let running: { task: Queued; stop: AbortController; done: Promise<void> } | null = null;

/** Queue a task for the worker's next free moment. */
export function laterInSpareTime(task: SpareTask): void {
  if (running?.task.key === task.key) return;
  const i = queue.findIndex((t) => t.key === task.key);
  if (i >= 0) queue.splice(i, 1);
  queue.unshift({ ...task, at: Date.now() });
  queue.length = Math.min(queue.length, KEEP);
}

/** Start the newest task, if none is running (the worker calls this while it waits for jobs). */
export function spareWork(): void {
  if (running) return;
  const now = Date.now();
  for (let i = queue.length - 1; i >= 0; i--) if (now - queue[i]!.at > MAX_AGE_MS) queue.splice(i, 1);
  const task = queue.shift();
  if (!task) return;
  const stop = new AbortController();
  const t0 = performance.now();
  const done = task
    .run(stop.signal)
    .then(
      () => console.log(`[spare] ${task.what} in ${((performance.now() - t0) / 1000).toFixed(1)}s`),
      (e: unknown) => {
        // Stopped for a job: first in line again for the next free moment (unless something newer took its key).
        if (stop.signal.aborted) {
          if (!queue.some((t) => t.key === task.key)) queue.unshift(task);
          queue.length = Math.min(queue.length, KEEP);
        } else console.warn(`[spare] ${task.what} failed: ${(e instanceof Error ? e.message : String(e)).trim().split(/\r?\n/).slice(-2).join(" ").slice(0, 300)}`);
      },
    )
    .finally(() => {
      running = null;
    });
  running = { task, stop, done };
}

/** Stop the running task, if any (a job came in, or the worker is leaving); it waits for the next free moment. */
export async function stopSpareWork(): Promise<void> {
  if (!running) return;
  const { stop, done } = running;
  stop.abort(new Error("a job came in"));
  await done;
}

/**
 * Run everything queued, one task after the other, and return how long it took in ms. For benchmarks and tests, where
 * it stands for the time someone takes to watch a version before asking for the next.
 */
export async function drainSpareWork(): Promise<number> {
  const t0 = performance.now();
  for (;;) {
    if (running) await running.done;
    if (!queue.length) break;
    spareWork();
  }
  return Math.round(performance.now() - t0);
}
