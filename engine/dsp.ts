import { readFile, writeFile } from "node:fs/promises";

/**
 * A small audio toolkit for the sound engine: noise, filters, oscillators, a stereo room reverb, panning and WAV I/O.
 * Everything runs at 48 kHz in Float32 so the built-in sound library (engine/sfx-synth.ts) and the effects mix
 * (engine/sfx.ts) never need FFmpeg for the per-sample work.
 */
export const SR = 48000;

export interface Stereo {
  L: Float32Array;
  R: Float32Array;
}

export const samples = (seconds: number) => Math.max(1, Math.round(seconds * SR));
export const stereo = (seconds: number): Stereo => ({ L: new Float32Array(samples(seconds)), R: new Float32Array(samples(seconds)) });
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
export const between = (r: () => number, a: number, b: number) => a + (b - a) * r();

/** Pink noise (Paul Kellet's filter): the natural "air" behind whooshes and cymbals. */
export function pinkNoise(r: () => number): () => number {
  let b0 = 0,
    b1 = 0,
    b2 = 0,
    b3 = 0,
    b4 = 0,
    b5 = 0,
    b6 = 0;
  return () => {
    const w = r() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    const out = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
    b6 = w * 0.115926;
    return out * 0.11;
  };
}
export const whiteNoise = (r: () => number) => () => r() * 2 - 1;

export type FilterType = "lowpass" | "highpass" | "bandpass" | "peak";

/** RBJ biquad. `set` can be called per block for sweeps (the state carries over, so sweeps stay click-free). */
export class Biquad {
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;
  constructor(type?: FilterType, f = 1000, q = 0.707, gainDb = 0) {
    if (type) this.set(type, f, q, gainDb);
  }
  set(type: FilterType, f: number, q = 0.707, gainDb = 0): this {
    const w = (2 * Math.PI * Math.min(Math.max(f, 10), SR * 0.45)) / SR;
    const cs = Math.cos(w);
    const alpha = Math.sin(w) / (2 * Math.max(0.05, q));
    const A = Math.pow(10, gainDb / 40);
    let b0: number, b1: number, b2: number, a0: number, a1: number, a2: number;
    switch (type) {
      case "lowpass":
        b0 = (1 - cs) / 2;
        b1 = 1 - cs;
        b2 = b0;
        a0 = 1 + alpha;
        a1 = -2 * cs;
        a2 = 1 - alpha;
        break;
      case "highpass":
        b0 = (1 + cs) / 2;
        b1 = -(1 + cs);
        b2 = b0;
        a0 = 1 + alpha;
        a1 = -2 * cs;
        a2 = 1 - alpha;
        break;
      case "bandpass":
        b0 = alpha;
        b1 = 0;
        b2 = -alpha;
        a0 = 1 + alpha;
        a1 = -2 * cs;
        a2 = 1 - alpha;
        break;
      case "peak":
        b0 = 1 + alpha * A;
        b1 = -2 * cs;
        b2 = 1 - alpha * A;
        a0 = 1 + alpha / A;
        a1 = -2 * cs;
        a2 = 1 - alpha / A;
        break;
    }
    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = a1 / a0;
    this.a2 = a2 / a0;
    return this;
  }
  run(x: number): number {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

/** Band-limited saw step correction (PolyBLEP), so rising synth sweeps don't alias. */
export function polyBlep(t: number, dt: number): number {
  if (t < dt) {
    const x = t / dt;
    return x + x - x * x - 1;
  }
  if (t > 1 - dt) {
    const x = (t - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}

/** Exponential glide from a to b as x goes 0 → 1 (pitches and cut-offs move this way). */
export const glide = (a: number, b: number, x: number) => a * Math.pow(b / a, Math.min(1, Math.max(0, x)));
export const smooth = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
export const soft = (x: number, drive = 1.5) => Math.tanh(drive * x) / Math.tanh(drive);

/** Equal-power pan gains for p in -1 (left) … 1 (right). */
export function panGains(p: number): [number, number] {
  const a = ((Math.min(1, Math.max(-1, p)) + 1) * Math.PI) / 4;
  return [Math.cos(a), Math.sin(a)];
}

/** Mix a mono signal into a stereo buffer at `at` seconds, with a gain and a fixed or moving pan. */
export function place(dst: Stereo, src: Float32Array, at: number, gain = 1, pan: number | ((x: number) => number) = 0) {
  const o = Math.round(at * SR);
  const n = src.length;
  for (let i = 0; i < n; i++) {
    const j = o + i;
    if (j < 0 || j >= dst.L.length) continue;
    const [gl, gr] = panGains(typeof pan === "number" ? pan : pan(i / n));
    dst.L[j]! += src[i]! * gain * gl;
    dst.R[j]! += src[i]! * gain * gr;
  }
}

export function mixInto(dst: Stereo, src: Stereo, at = 0, gain = 1) {
  const o = Math.round(at * SR);
  for (let i = 0; i < src.L.length; i++) {
    const j = o + i;
    if (j < 0 || j >= dst.L.length) continue;
    dst.L[j]! += src.L[i]! * gain;
    dst.R[j]! += src.R[i]! * gain;
  }
}

/* ---------------- reverb (Freeverb: 8 combs + 4 all-passes per side) ---------------- */

const COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
const ALLPASSES = [556, 441, 341, 225];
const SPREAD = 23;

class Comb {
  private buf: Float32Array;
  private i = 0;
  private store = 0;
  constructor(size: number) {
    this.buf = new Float32Array(size);
  }
  run(x: number, feedback: number, damp: number): number {
    const out = this.buf[this.i]!;
    this.store = out * (1 - damp) + this.store * damp;
    this.buf[this.i] = x + this.store * feedback;
    if (++this.i >= this.buf.length) this.i = 0;
    return out;
  }
}
class AllPass {
  private buf: Float32Array;
  private i = 0;
  constructor(size: number) {
    this.buf = new Float32Array(size);
  }
  run(x: number): number {
    const b = this.buf[this.i]!;
    this.buf[this.i] = x + b * 0.5;
    if (++this.i >= this.buf.length) this.i = 0;
    return b - x;
  }
}

export interface ReverbOptions {
  /** 0 = a small room, 1 = a hall. */
  room?: number;
  /** 0 = bright, 1 = dark tail. */
  damp?: number;
  /** Wet level added on top of the dry sound. */
  wet?: number;
  /** Cut lows going into the tail so it never turns to mud (Hz). */
  lowCut?: number;
  /** Level of the original sound kept in the buffer (0 = only the tail). */
  dry?: number;
}

/** Adds a stereo room tail in place (the buffer must already have room for the tail). */
export function reverb(st: Stereo, o: ReverbOptions = {}) {
  const scale = SR / 44100;
  const feedback = 0.7 + 0.28 * (o.room ?? 0.5);
  const damp = 0.4 * (o.damp ?? 0.5);
  const wet = o.wet ?? 0.2;
  const dry = o.dry ?? 1;
  const combsL = COMBS.map((c) => new Comb(Math.round(c * scale)));
  const combsR = COMBS.map((c) => new Comb(Math.round((c + SPREAD) * scale)));
  const apL = ALLPASSES.map((a) => new AllPass(Math.round(a * scale)));
  const apR = ALLPASSES.map((a) => new AllPass(Math.round((a + SPREAD) * scale)));
  const hp = new Biquad("highpass", o.lowCut ?? 180, 0.7);
  const n = st.L.length;
  for (let i = 0; i < n; i++) {
    const x = hp.run((st.L[i]! + st.R[i]!) * 0.015);
    let l = 0;
    let r = 0;
    for (let k = 0; k < 8; k++) {
      l += combsL[k]!.run(x, feedback, damp);
      r += combsR[k]!.run(x, feedback, damp);
    }
    for (let k = 0; k < 4; k++) {
      l = apL[k]!.run(l);
      r = apR[k]!.run(r);
    }
    st.L[i] = st.L[i]! * dry + l * wet * 3;
    st.R[i] = st.R[i]! * dry + r * wet * 3;
  }
}

/* ---------------- analysis and finishing ---------------- */

/**
 * Loudness of the loudest 150 ms, K-weighted (ITU-R BS.1770 filters at 48 kHz), in LUFS: the scale the SFX Kit states
 * its levels on, so sounds from any source can be levelled against each other. Both channels count (a mono sound
 * played on both speakers reads +3 dB, as in the kit).
 */
export function loudness150(st: Stereo): number {
  const kw = (x: Float32Array) => {
    const out = new Float32Array(x.length);
    let x1 = 0,
      x2 = 0,
      y1 = 0,
      y2 = 0,
      z1 = 0,
      z2 = 0,
      w1 = 0,
      w2 = 0;
    for (let i = 0; i < x.length; i++) {
      const s = x[i]!;
      const y = 1.53512485958697 * s - 2.69169618940638 * x1 + 1.19839281085285 * x2 + 1.69065929318241 * y1 - 0.73248077421585 * y2;
      x2 = x1;
      x1 = s;
      y2 = y1;
      y1 = y;
      const w = y - 2 * z1 + z2 + 1.99004745483398 * w1 - 0.99007225036621 * w2;
      z2 = z1;
      z1 = y;
      w2 = w1;
      w1 = w;
      out[i] = w;
    }
    return out;
  };
  const l = kw(st.L);
  const r = kw(st.R);
  const win = Math.round(SR * 0.15);
  const hop = Math.round(SR * 0.01);
  let best = 1e-12;
  if (l.length <= win) {
    let s = 0;
    for (let i = 0; i < l.length; i++) s += l[i]! * l[i]! + r[i]! * r[i]!;
    best = s / win;
  } else {
    const prefix = new Float64Array(l.length + 1);
    for (let i = 0; i < l.length; i++) prefix[i + 1] = prefix[i]! + l[i]! * l[i]! + r[i]! * r[i]!;
    for (let i = 0; i + win <= l.length; i += hop) best = Math.max(best, (prefix[i + win]! - prefix[i]!) / win);
  }
  return -0.691 + 10 * Math.log10(best);
}

/** Where the sound becomes audible: the first 10 ms within 30 dB of its loudest. */
export function audibleStart(st: Stereo): number {
  const win = Math.round(SR * 0.005);
  let peak = 1e-9;
  for (let i = 0; i < st.L.length; i++) peak = Math.max(peak, Math.abs(st.L[i]!), Math.abs(st.R[i]!));
  const floor = peak * 0.0316;
  for (let i = 0; i < st.L.length; i += win) {
    if (Math.abs(st.L[i]!) > floor || Math.abs(st.R[i]!) > floor) return i / SR;
  }
  return 0;
}

export interface SoundStats {
  /** Seconds from the start of the file to its hit (the loudest 10 ms). */
  peak: number;
  /** Loudness of the part that sounds, dBFS RMS (used to level sounds from different sources). */
  rms: number;
  duration: number;
}

export function analyse(st: Stereo): SoundStats {
  const n = st.L.length;
  const win = Math.round(SR * 0.01);
  let best = 0;
  let bestAt = 0;
  let sum = 0;
  let energy = 0;
  let active = 0;
  const frames: number[] = [];
  for (let i = 0; i < n; i++) {
    const e = (st.L[i]! * st.L[i]! + st.R[i]! * st.R[i]!) / 2;
    sum += e;
    if (i >= win) {
      const o = (st.L[i - win]! * st.L[i - win]! + st.R[i - win]! * st.R[i - win]!) / 2;
      sum -= o;
    }
    if (i % win === 0) frames.push(sum / win);
    if (sum > best) {
      best = sum;
      bestAt = i - win / 2;
    }
  }
  // RMS over the frames within 30 dB of the loudest: the body of the sound, not its silent tail.
  const top = Math.max(...frames, 1e-12);
  for (const f of frames) {
    if (f > top / 1000) {
      energy += f;
      active++;
    }
  }
  return { peak: Math.max(0, bestAt / SR), rms: gainToDb(Math.sqrt(energy / Math.max(1, active))), duration: n / SR };
}

/** Peak-normalise to `ceiling`, trim the silent tail (with a short fade) and fade in the first millisecond. */
export function finish(st: Stereo, ceiling = 0.89): Stereo {
  let peak = 1e-9;
  for (let i = 0; i < st.L.length; i++) peak = Math.max(peak, Math.abs(st.L[i]!), Math.abs(st.R[i]!));
  const g = ceiling / peak;
  let last = 0;
  const floor = ceiling * 0.0012; // about -58 dB
  for (let i = 0; i < st.L.length; i++) {
    st.L[i]! *= g;
    st.R[i]! *= g;
    if (Math.abs(st.L[i]!) > floor || Math.abs(st.R[i]!) > floor) last = i;
  }
  const end = Math.min(st.L.length, last + Math.round(SR * 0.02));
  const out: Stereo = { L: st.L.slice(0, end), R: st.R.slice(0, end) };
  const fadeOut = Math.min(Math.round(SR * 0.03), end);
  for (let i = 0; i < fadeOut; i++) {
    const k = i / fadeOut;
    out.L[end - 1 - i]! *= k;
    out.R[end - 1 - i]! *= k;
  }
  const fadeIn = Math.min(48, end);
  for (let i = 0; i < fadeIn; i++) {
    out.L[i]! *= i / fadeIn;
    out.R[i]! *= i / fadeIn;
  }
  return out;
}

export function reverse(st: Stereo): Stereo {
  return { L: st.L.slice().reverse(), R: st.R.slice().reverse() };
}

/* ---------------- WAV ---------------- */

export function encodeWav(st: Stereo): Buffer {
  const n = st.L.length;
  const data = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, st.L[i]!)) * 32767), i * 4);
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, st.R[i]!)) * 32767), i * 4 + 2);
  }
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(2, 22);
  h.writeUInt32LE(SR, 24);
  h.writeUInt32LE(SR * 4, 28);
  h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

export const writeWav = (file: string, st: Stereo) => writeFile(file, encodeWav(st));

/** Reads 16/24-bit PCM or 32-bit float WAV, mono or stereo. Other sample rates are resampled (linear) to 48 kHz. */
export function decodeWav(buf: Buffer): Stereo {
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") throw new Error("not a WAV file");
  let off = 12;
  let fmt: { format: number; channels: number; rate: number; bits: number } | null = null;
  let data: Buffer | null = null;
  while (off + 8 <= buf.length) {
    const id = buf.toString("ascii", off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    const body = off + 8;
    if (id === "fmt ") fmt = { format: buf.readUInt16LE(body), channels: buf.readUInt16LE(body + 2), rate: buf.readUInt32LE(body + 4), bits: buf.readUInt16LE(body + 14) };
    else if (id === "data") data = buf.subarray(body, Math.min(buf.length, body + size));
    off = body + size + (size % 2);
  }
  if (!fmt || !data) throw new Error("WAV without fmt or data");
  const bytes = fmt.bits / 8;
  const frame = bytes * fmt.channels;
  const n = Math.floor(data.length / frame);
  const read = (o: number) =>
    fmt!.format === 3 && fmt!.bits === 32 ? data!.readFloatLE(o) : fmt!.bits === 16 ? data!.readInt16LE(o) / 32768 : fmt!.bits === 24 ? data!.readIntLE(o, 3) / 8388608 : data!.readInt32LE(o) / 2147483648;
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    L[i] = read(i * frame);
    R[i] = fmt.channels > 1 ? read(i * frame + bytes) : L[i]!;
  }
  if (fmt.rate === SR) return { L, R };
  return resample({ L, R }, fmt.rate / SR);
}

export const readWav = async (file: string) => decodeWav(await readFile(file));

/** Play back at `rate` (1.03 = 3% faster and higher): small pitch changes keep repeated sounds from sounding copied. */
export function resample(st: Stereo, rate: number): Stereo {
  if (Math.abs(rate - 1) < 1e-4) return st;
  const n = Math.max(1, Math.floor(st.L.length / rate));
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i * rate;
    const k = Math.floor(x);
    const f = x - k;
    const k1 = Math.min(st.L.length - 1, k + 1);
    L[i] = st.L[k]! * (1 - f) + st.L[k1]! * f;
    R[i] = st.R[k]! * (1 - f) + st.R[k1]! * f;
  }
  return { L, R };
}
