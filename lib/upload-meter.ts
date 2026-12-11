/**
 * Upload speed and time left for the composer, from samples of the bytes sent so far. No browser APIs, so the maths is
 * tested on its own (skills-check upload.meter).
 */
export interface Sample {
  /** performance.now() when it was taken. */
  at: number;
  /** Bytes sent so far, all files together (a retried file counts again: it is sent again). */
  bytes: number;
}

/** How far back the speed looks: long enough to smooth a bumpy connection, short enough to follow a change. */
export const SPEED_WINDOW_MS = 6000;

/** The samples worth keeping: the window, plus the one just before it, so a quiet spell still spans the window. */
export function keepSamples(samples: Sample[], now: number, windowMs = SPEED_WINDOW_MS): Sample[] {
  const i = samples.findIndex((s) => now - s.at <= windowMs);
  if (i === -1) return samples.slice(-1);
  return samples.slice(Math.max(0, i - 1));
}

/** Bytes a second across the samples; null until they span 1.5 s (the first moments of an upload jump around). */
export function speedOf(samples: Sample[]): number | null {
  if (samples.length < 2) return null;
  const a = samples[0]!;
  const b = samples[samples.length - 1]!;
  const dt = (b.at - a.at) / 1000;
  return dt >= 1.5 ? Math.max(0, (b.bytes - a.bytes) / dt) : null;
}

/** "640 KB", "4.2 MB", "38 MB", "1.3 GB". */
export function fmtBytes(n: number): string {
  if (n < 1024 ** 2) return `${Math.max(1, Math.round(n / 1024))} KB`;
  if (n < 1024 ** 3) {
    const mb = n / 1024 ** 2;
    return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
  }
  const gb = n / 1024 ** 3;
  return `${gb < 10 ? gb.toFixed(1) : Math.round(gb)} GB`;
}

/** "4.2 MB/s", "18 MB/s", "350 KB/s". */
export function fmtSpeed(bps: number): string {
  const mb = bps / 1024 ** 2;
  if (mb >= 1) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB/s`;
  return `${Math.max(1, Math.round(bps / 1024))} KB/s`;
}

/**
 * "about 40 s left", "about 3 min left", "about 1 h 5 min left"; rounded up so it never promises too soon. Null with
 * no speed yet (or none at all: a stalled connection says so on its own).
 */
export function timeLeft(remaining: number, bps: number | null): string | null {
  if (bps === null || bps <= 0) return null;
  const s = remaining / bps;
  if (s < 10) return "a few seconds left";
  if (s < 60) return `about ${Math.ceil(s / 5) * 5} s left`;
  const min = Math.ceil(s / 60);
  if (min < 60) return `about ${min} min left`;
  const h = Math.floor(min / 60);
  return `about ${h} h${min % 60 ? ` ${min % 60} min` : ""} left`;
}
