import { AsyncLocalStorage } from "node:async_hooks";

/**
 * The running job's deadline, carried through every async call it makes without threading a parameter through the
 * engine: child processes (FFmpeg, ffprobe, the HTML layer encoder), AI and stock-footage requests and storage
 * transfers all stop when the worker gives up on the job. Outside a job (web requests, scripts) there is no signal and
 * everything behaves as before.
 */
const store = new AsyncLocalStorage<AbortSignal>();

/** Run fn with `signal` as the job signal for everything it calls. */
export function withJobSignal<T>(signal: AbortSignal, fn: () => Promise<T>): Promise<T> {
  return store.run(signal, fn);
}

/** The running job's signal, if any. */
export const jobSignal = (): AbortSignal | undefined => store.getStore();

/** `signal` combined with the running job's signal (for fetch, SDK calls and timers). */
export function withJob(signal?: AbortSignal): AbortSignal | undefined {
  const job = store.getStore();
  if (!job) return signal;
  return signal ? AbortSignal.any([signal, job]) : job;
}

/** Why a signal fired, in words (a deadline, a shutdown or a timeout). */
export function abortReason(signal: AbortSignal): string {
  const r: unknown = signal.reason;
  if (r instanceof Error) return r.message;
  return typeof r === "string" ? r : "cancelled";
}

/** Throw if the running job was cancelled (cheap; call between long steps). */
export function throwIfJobAborted(): void {
  const s = store.getStore();
  if (s?.aborted) throw s.reason instanceof Error ? s.reason : new Error(abortReason(s));
}

/**
 * Wait for `p`, but stop waiting when `signal` fires: for SDK calls that take no abort signal (the call itself may run
 * on in the background). A timeout rejects with `timeoutMessage`; the job's deadline with its own reason.
 */
export function raceSignal<T>(p: Promise<T>, signal: AbortSignal | undefined, timeoutMessage = "timed out"): Promise<T> {
  if (!signal) return p;
  const reason = (): Error => {
    const r: unknown = signal.reason;
    if ((r as { name?: unknown } | null)?.name === "TimeoutError") return new Error(timeoutMessage);
    return r instanceof Error ? r : new Error(abortReason(signal));
  };
  if (signal.aborted) {
    p.catch(() => undefined);
    return Promise.reject(reason());
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(reason());
    signal.addEventListener("abort", onAbort, { once: true });
    p.then(
      (v) => {
        signal.removeEventListener("abort", onAbort);
        resolve(v);
      },
      (e: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(e);
      },
    );
  });
}
