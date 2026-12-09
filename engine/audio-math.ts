/**
 * The bits of audio maths both the server's sound engine (engine/dsp.ts) and the editor's preview use: decibels,
 * equal-power panning and the seeded random numbers that pick sounds. Pure: no Node imports.
 */

export const SR = 48000;

export const dbToGain = (db: number) => Math.pow(10, db / 20);
export const gainToDb = (g: number) => 20 * Math.log10(Math.max(1e-9, g));

/** Deterministic random numbers in [0, 1): the same seed always designs the same sound. */
export function rng(seed: number): () => number {
  let x = (seed * 2654435761) >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x / 4294967296;
  };
}

/** Equal-power pan gains for p in -1 (left) … 1 (right). */
export function panGains(p: number): [number, number] {
  const a = ((Math.min(1, Math.max(-1, p)) + 1) * Math.PI) / 4;
  return [Math.cos(a), Math.sin(a)];
}
