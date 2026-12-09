/**
 * KivoEdit starter music: royalty-free backing tracks synthesized in code (no samples, no licences, nothing downloaded).
 * Every track sits on an exact beat grid (first downbeat at 0:00), so the engine can snap cuts to the beat.
 * Add licensed tracks next to these any time; the engine picks by mood.
 *
 *   npx tsx scripts/make-music.ts        → assets/music/*.m4a + manifest.json (keeps any other tracks listed there)
 *   ONLY=em-drift npx tsx scripts/make-music.ts   → just that track
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const SR = 48000;
const OUT = path.resolve("assets/music");

/* ---------------- tiny DSP kit ---------------- */

let seed = 7;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0), seed / 4294967296);
const noise = () => rand() * 2 - 1;
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
const TAU = Math.PI * 2;

class Biquad {
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;
  constructor(
    private type: "lp" | "hp" | "bp",
    f: number,
    private q = 0.707,
  ) {
    this.set(f);
  }
  set(f: number) {
    const w = (TAU * Math.min(Math.max(f, 20), SR * 0.45)) / SR;
    const c = Math.cos(w);
    const a = Math.sin(w) / (2 * this.q);
    const a0 = 1 + a;
    let b0: number, b1: number, b2: number;
    if (this.type === "lp") [b0, b1, b2] = [(1 - c) / 2, 1 - c, (1 - c) / 2];
    else if (this.type === "hp") [b0, b1, b2] = [(1 + c) / 2, -(1 + c), (1 + c) / 2];
    else [b0, b1, b2] = [a, 0, -a];
    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = (-2 * c) / a0;
    this.a2 = (1 - a) / a0;
  }
  run(x: number) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

/** Band-limited saw (polyBLEP) so bright synths don't alias. */
function polyblep(t: number, dt: number) {
  if (t < dt) {
    t /= dt;
    return t + t - t * t - 1;
  }
  if (t > 1 - dt) {
    t = (t - 1) / dt;
    return t * t + t + t + 1;
  }
  return 0;
}

const len = (sec: number) => Math.max(1, Math.round(sec * SR));

/* ---------------- instruments (mono buffers) ---------------- */

function kick(punch = 1, decay = 6.5): Float32Array {
  const out = new Float32Array(len(0.5));
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    ph += (TAU * (46 + 118 * punch * Math.exp(-t * 30))) / SR;
    const click = i < SR * 0.004 ? noise() * 0.5 * (1 - i / (SR * 0.004)) : 0;
    out[i] = Math.tanh((Math.sin(ph) * Math.exp(-t * decay) + click) * 1.7) * 0.95;
  }
  return out;
}

/** Saturated 808: the kick and the bassline in one. */
function sub808(note: number, dur: number): Float32Array {
  const out = new Float32Array(len(dur + 0.05));
  const f = midi(note);
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    ph += (TAU * f * (1 + 0.6 * Math.exp(-t * 40))) / SR;
    const env = Math.min(1, t / 0.004) * Math.exp(-t * 1.4) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.05) : 1);
    out[i] = Math.tanh(Math.sin(ph) * 2.4) * env * 0.85;
  }
  return out;
}

function snare(tone = 185): Float32Array {
  const out = new Float32Array(len(0.3));
  const bp = new Biquad("bp", 1900, 0.7);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    out[i] = bp.run(noise()) * Math.exp(-t * 16) * 1.6 + Math.sin(TAU * tone * t) * Math.exp(-t * 32) * 0.5;
  }
  return out;
}

function clap(): Float32Array {
  const out = new Float32Array(len(0.35));
  const bp = new Biquad("bp", 1250, 0.9);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    let env = Math.exp(-Math.max(0, t - 0.022) * 11) * 0.7;
    for (const s of [0, 0.011, 0.022]) if (t >= s && t < s + 0.009) env = Math.max(env, Math.exp(-(t - s) * 300));
    out[i] = bp.run(noise()) * env * 2.2;
  }
  return out;
}

function hat(open = false): Float32Array {
  const out = new Float32Array(len(open ? 0.38 : 0.08));
  const h1 = new Biquad("hp", 7200);
  const h2 = new Biquad("hp", 7200);
  for (let i = 0; i < out.length; i++) out[i] = h2.run(h1.run(noise())) * Math.exp(-(i / SR) * (open ? 8 : 65)) * 0.55;
  return out;
}

function shaker(): Float32Array {
  const out = new Float32Array(len(0.09));
  const bp = new Biquad("bp", 6000, 1.2);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    out[i] = bp.run(noise()) * Math.min(1, t / 0.012) * Math.exp(-t * 45) * 0.9;
  }
  return out;
}

function rim(): Float32Array {
  const out = new Float32Array(len(0.07));
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    out[i] = (Math.sin(TAU * 820 * t) * 0.7 + noise() * 0.25) * Math.exp(-t * 70);
  }
  return out;
}

function tom(note: number): Float32Array {
  const out = new Float32Array(len(0.7));
  let ph = 0;
  const f = midi(note);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    ph += (TAU * f * (1 + 0.5 * Math.exp(-t * 18))) / SR;
    out[i] = Math.tanh(Math.sin(ph) * 1.5) * Math.exp(-t * 4.5) * 0.8;
  }
  return out;
}

/** Karplus-Strong plucked string: guitar-ish, harp-ish, pizzicato-ish depending on brightness. */
function pluck(note: number, dur: number, bright = 0.5, decay = 0.996): Float32Array {
  const out = new Float32Array(len(dur + 0.3));
  const n = Math.max(2, Math.round(SR / midi(note)));
  const line = new Float32Array(n);
  let prev = 0;
  for (let i = 0; i < n; i++) {
    prev = prev + (1 - bright * 0.8) * (noise() - prev);
    line[i] = prev;
  }
  let idx = 0;
  for (let i = 0; i < out.length; i++) {
    const next = (idx + 1) % n;
    const v = line[idx]!;
    line[idx] = (v + line[next]!) * 0.5 * decay;
    const t = i / SR;
    out[i] = v * (t > dur ? Math.max(0, 1 - (t - dur) / 0.3) : 1);
    idx = next;
  }
  return out;
}

/** Electric piano (2-operator FM) for lofi keys and cinematic piano. */
function epiano(note: number, dur: number, vel = 1): Float32Array {
  const out = new Float32Array(len(dur + 0.6));
  const f = midi(note);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const idx = 1.6 * Math.exp(-t * 3.2) * vel;
    const env = Math.min(1, t / 0.003) * Math.exp(-t * 1.1) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.6) : 1);
    out[i] = (Math.sin(TAU * f * t + idx * Math.sin(TAU * f * t)) + 0.12 * Math.sin(TAU * f * 4.02 * t) * Math.exp(-t * 9)) * env * 0.4 * vel;
  }
  return out;
}

/** Warm pad: detuned band-limited saws through a slowly moving lowpass. */
function pad(notes: number[], dur: number, cutoff = 1400): Float32Array {
  const out = new Float32Array(len(dur + 0.7));
  const lp = new Biquad("lp", cutoff, 0.8);
  const oscs = notes.flatMap((n) => [midi(n) * 0.996, midi(n) * 1.004]).map((f) => ({ f, ph: rand() }));
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    if (i % 64 === 0) lp.set(cutoff * (1 + 0.25 * Math.sin(TAU * 0.15 * t)));
    let s = 0;
    for (const o of oscs) {
      const dt = o.f / SR;
      o.ph += dt;
      if (o.ph >= 1) o.ph -= 1;
      s += 2 * o.ph - 1 - polyblep(o.ph, dt);
    }
    const env = Math.min(1, t / 0.35) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.7) : 1);
    out[i] = lp.run(s / oscs.length) * env * 0.5;
  }
  return out;
}

/** Saw bass with a filter "pluck" on each note. */
function bass(note: number, dur: number, open = 900): Float32Array {
  const out = new Float32Array(len(dur + 0.03));
  const lp = new Biquad("lp", 400, 1.1);
  const f = midi(note);
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    if (i % 32 === 0) lp.set(180 + open * Math.exp(-t * 14));
    const dt = f / SR;
    ph += dt;
    if (ph >= 1) ph -= 1;
    const saw = 2 * ph - 1 - polyblep(ph, dt);
    const env = Math.min(1, t / 0.003) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.03) : 1);
    out[i] = Math.tanh((lp.run(saw) + 0.6 * Math.sin(TAU * f * t)) * 1.4) * env * 0.6;
  }
  return out;
}

/** Soft sine lead with vibrato (the "whistle" in quirky tracks). */
function lead(note: number, dur: number): Float32Array {
  const out = new Float32Array(len(dur + 0.08));
  const f = midi(note);
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    ph += (TAU * f * (1 + 0.006 * Math.sin(TAU * 5.5 * t) * Math.min(1, t / 0.2))) / SR;
    const env = Math.min(1, t / 0.02) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.08) : 1);
    out[i] = (Math.sin(ph) + 0.15 * Math.sin(2 * ph)) * env * 0.35;
  }
  return out;
}

/* ---------------- the mix ---------------- */

class Mix {
  L: Float32Array;
  R: Float32Array;
  sendL: Float32Array;
  sendR: Float32Array;
  duck: Float32Array;
  constructor(public seconds: number) {
    const n = len(seconds + 3);
    this.L = new Float32Array(n);
    this.R = new Float32Array(n);
    this.sendL = new Float32Array(n);
    this.sendR = new Float32Array(n);
    this.duck = new Float32Array(n).fill(1);
  }
  /** Mix a mono buffer at `t` seconds. pan -1..1, verb = reverb send, ducked = follows the sidechain. */
  add(buf: Float32Array, t: number, gain = 1, pan = 0, verb = 0, ducked = false) {
    const start = Math.round(t * SR);
    const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4);
    const gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = 0; i < buf.length; i++) {
      const k = start + i;
      if (k < 0 || k >= this.L.length) continue;
      const d = ducked ? this.duck[k]! : 1;
      const v = buf[i]! * d;
      this.L[k] = this.L[k]! + v * gl;
      this.R[k] = this.R[k]! + v * gr;
      if (verb) {
        this.sendL[k] = this.sendL[k]! + v * gl * verb;
        this.sendR[k] = this.sendR[k]! + v * gr * verb;
      }
    }
  }
  /** House-style pumping: everything "ducked" dips under each kick. */
  sidechain(times: number[], depth = 0.55, release = 7) {
    for (const t0 of times) {
      const s = Math.round(t0 * SR);
      for (let i = 0; i < SR * 0.45 && s + i < this.duck.length; i++) {
        const g = 1 - depth * Math.exp(-(i / SR) * release);
        this.duck[s + i] = Math.min(this.duck[s + i]!, g);
      }
    }
  }
}

/** Small Freeverb-style room for the send bus. */
function reverb(input: Float32Array, spread: number, room = 0.8): Float32Array {
  const scale = SR / 44100;
  const combs = [1116, 1188, 1277, 1356, 1422, 1491].map((d) => ({ buf: new Float32Array(Math.round((d + spread) * scale)), i: 0, f: 0 }));
  const aps = [556, 441, 341].map((d) => ({ buf: new Float32Array(Math.round((d + spread) * scale)), i: 0 }));
  const out = new Float32Array(input.length);
  for (let n = 0; n < input.length; n++) {
    const x = input[n]! * 0.2;
    let s = 0;
    for (const c of combs) {
      const y = c.buf[c.i]!;
      c.f = y * 0.75 + c.f * 0.25;
      c.buf[c.i] = x + c.f * room;
      c.i = (c.i + 1) % c.buf.length;
      s += y;
    }
    for (const a of aps) {
      const b = a.buf[a.i]!;
      a.buf[a.i] = s + b * 0.5;
      s = b - s;
      a.i = (a.i + 1) % a.buf.length;
    }
    out[n] = s;
  }
  return out;
}

function master(m: Mix, file: string) {
  const wl = reverb(m.sendL, 0);
  const wr = reverb(m.sendR, 23);
  const hpL = new Biquad("hp", 28);
  const hpR = new Biquad("hp", 28);
  const n = len(m.seconds);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  let peak = 1e-9;
  for (let i = 0; i < n; i++) {
    // Gentle glue: soft clip, then a short fade at the very end so a looping track doesn't click.
    const fade = i > n - SR * 0.05 ? (n - i) / (SR * 0.05) : 1;
    L[i] = Math.tanh(hpL.run(m.L[i]! + wl[i]!) * 1.1) * fade;
    R[i] = Math.tanh(hpR.run(m.R[i]! + wr[i]!) * 1.1) * fade;
    peak = Math.max(peak, Math.abs(L[i]!), Math.abs(R[i]!));
  }
  const g = 0.89 / peak;
  const pcm = Buffer.alloc(44 + n * 4);
  pcm.write("RIFF", 0);
  pcm.writeUInt32LE(36 + n * 4, 4);
  pcm.write("WAVEfmt ", 8);
  pcm.writeUInt32LE(16, 16);
  pcm.writeUInt16LE(1, 20);
  pcm.writeUInt16LE(2, 22);
  pcm.writeUInt32LE(SR, 24);
  pcm.writeUInt32LE(SR * 4, 28);
  pcm.writeUInt16LE(4, 32);
  pcm.writeUInt16LE(16, 34);
  pcm.write("data", 36);
  pcm.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i]! * g)) * 32767), 44 + i * 4);
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i]! * g)) * 32767), 46 + i * 4);
  }
  const wav = file.replace(/\.m4a$/, ".wav");
  writeFileSync(wav, pcm);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", wav, "-c:a", "aac", "-b:a", "192k", file]);
  rmSync(wav);
}

/* ---------------- songs ---------------- */

interface Song {
  id: string;
  title: string;
  moods: string[];
  bpm: number;
  bars: number;
  build: (m: Mix, b: (bar: number, step?: number) => number, s16: number) => void;
}

/** The same note name in the octave starting at `lo` (keeps basslines where phone speakers can still play them). */
const reg = (root: number, lo: number) => lo + ((((root - lo) % 12) + 12) % 12);

/** Chord tones: root + intervals (semitones). */
const chord = (root: number, kind: "min" | "maj" | "maj7" | "min7") => ({ min: [0, 3, 7], maj: [0, 4, 7], maj7: [0, 4, 7, 11], min7: [0, 3, 7, 10] })[kind].map((x) => root + x);

const SONGS: Song[] = [
  {
    id: "em-night-drive",
    title: "Night Drive",
    moods: ["energetic", "hype", "trap", "phonk", "workout", "electronic"],
    bpm: 140,
    bars: 64,
    build(m, b, s16) {
      const prog: Array<[number, "min" | "maj"]> = [
        [57, "min"],
        [53, "maj"],
        [48, "maj"],
        [55, "maj"],
      ];
      for (let bar = 0; bar < this.bars; bar++) {
        const [root, kind] = prog[bar % 4]!;
        const notes = chord(root, kind);
        const intro = bar < 4;
        const breakdown = bar >= 36 && bar < 40;
        m.add(pad(notes.map((n) => n - 12), 4 * 4 * s16 - 0.1, intro ? 900 : 1500), b(bar), 0.32, 0, 0.35);
        // Dark pluck arpeggio, 8ths, chord tones up an octave.
        for (let k = 0; k < 8; k++) m.add(pluck(notes[k % 3]! + (k % 4 === 3 ? 12 : 0), 0.18, 0.55), b(bar, k * 2), 0.32, k % 2 ? 0.35 : -0.35, 0.3);
        if (intro || breakdown) continue;
        // 808 on 1 and the "and" of 3, following the root.
        m.add(sub808(reg(root, 33), 2.5 * 4 * s16), b(bar, 0), 0.9);
        m.add(sub808(reg(root, 33), 1.5 * 4 * s16), b(bar, 10), 0.75);
        m.add(kick(1.1, 9), b(bar, 0), 0.6);
        m.add(clap(), b(bar, 8), 0.6, 0, 0.12);
        m.add(snare(200), b(bar, 8), 0.35);
        // Hats in 8ths, rolling 16ths/32nds at the end of every 2nd bar.
        for (let k = 0; k < 16; k += 2) m.add(hat(), b(bar, k), 0.42, 0.2);
        if (bar % 2 === 1) for (let k = 0; k < 8; k++) m.add(hat(), b(bar, 12) + k * s16 * 0.5, 0.3, -0.2);
        if (bar % 8 === 7) m.add(hat(true), b(bar, 14), 0.35, 0.3);
      }
    },
  },
  {
    id: "em-pulse",
    title: "Pulse",
    moods: ["energetic", "electronic", "upbeat", "workout", "hype"],
    bpm: 124,
    bars: 56,
    build(m, b, s16) {
      const prog: Array<[number, "min" | "maj"]> = [
        [53, "min"],
        [49, "maj"],
        [56, "maj"],
        [51, "maj"],
      ];
      const kicks: number[] = [];
      for (let bar = 0; bar < this.bars; bar++) for (let q = 0; q < 4; q++) kicks.push(b(bar, q * 4));
      m.sidechain(kicks);
      for (let bar = 0; bar < this.bars; bar++) {
        const [root, kind] = prog[bar % 4]!;
        const notes = chord(root, kind);
        const intro = bar < 4;
        const drop = bar >= 28 && bar < 30;
        for (let q = 0; q < 4; q++) if (!drop) m.add(kick(1, 7.5), b(bar, q * 4), 0.85);
        for (const k of [2, 6, 10, 14]) m.add(hat(true), b(bar, k), 0.26, 0.25, 0.05, true);
        for (let k = 0; k < 16; k++) if (k % 2) m.add(hat(), b(bar, k), 0.16, -0.25);
        if (intro) continue;
        m.add(clap(), b(bar, 4), 0.55, 0, 0.15);
        m.add(clap(), b(bar, 12), 0.55, 0, 0.15);
        m.add(pad(notes, 4 * 4 * s16 - 0.05, 1700), b(bar), 0.36, 0, 0.3, true);
        // Offbeat bass, octave on the last one.
        for (const k of [2, 6, 10, 14]) m.add(bass(reg(root, 36) + (k === 14 ? 12 : 0), 0.9 * 2 * s16), b(bar, k), 0.62, 0, 0, true);
        // Chord stabs every other bar.
        if (bar % 2 === 1) for (const k of [3, 7]) for (const n of notes) m.add(pluck(n + 12, 0.12, 0.85, 0.99), b(bar, k), 0.13, 0, 0.35);
      }
    },
  },
  {
    id: "em-paper-moon",
    title: "Paper Moon",
    moods: ["chill", "lofi", "dreamy", "ambient"],
    bpm: 82,
    bars: 36,
    build(m, b, s16) {
      const prog: Array<[number, "maj7" | "min7"]> = [
        [53, "maj7"],
        [52, "min7"],
        [50, "min7"],
        [48, "maj7"],
      ];
      const swing = (step: number) => (step % 2 ? s16 * 0.16 : 0);
      for (let bar = 0; bar < this.bars; bar++) {
        const [root, kind] = prog[bar % 4]!;
        const notes = chord(root, kind);
        // Comped keys on 1 and the "and" of 2, a little behind the beat.
        m.add(sumBufs(notes.map((n) => epiano(n, 1.4, 0.8))), b(bar, 0) + 0.012, 0.42, -0.15, 0.35);
        m.add(sumBufs(notes.slice(1).map((n) => epiano(n + 12, 0.6, 0.55))), b(bar, 6) + swing(6), 0.3, 0.2, 0.4);
        // Vinyl crackle.
        for (let k = 0; k < 6; k++) m.add(Float32Array.from({ length: 40 }, () => noise() * 0.6), b(bar) + rand() * 16 * s16, 0.08, rand() * 2 - 1);
        if (bar < 2) continue;
        m.add(sine(reg(root, 38), 3.92 * 4 * s16, 0.5), b(bar, 0), 0.38);
        m.add(kick(0.7, 7), b(bar, 0), 0.6);
        m.add(kick(0.7, 7), b(bar, 10) + swing(10), 0.45);
        m.add(snare(170), b(bar, 4), 0.42, 0, 0.3);
        m.add(snare(170), b(bar, 12), 0.42, 0, 0.3);
        for (let k = 0; k < 16; k += 2) m.add(hat(), b(bar, k) + swing(k), k % 4 ? 0.14 : 0.22, 0.3);
      }
    },
  },
  {
    id: "em-wide-open",
    title: "Wide Open",
    moods: ["cinematic", "epic", "ambient"],
    bpm: 90,
    bars: 40,
    build(m, b, s16) {
      const prog: Array<[number, "min" | "maj"]> = [
        [57, "min"],
        [53, "maj"],
        [48, "maj"],
        [55, "maj"],
      ];
      const melody = [76, 74, 72, 71, 72, 74, 76, 79];
      for (let bar = 0; bar < this.bars; bar++) {
        const [root, kind] = prog[bar % 4]!;
        const notes = chord(root, kind);
        const big = bar >= 8;
        m.add(pad([...notes.map((n) => n - 12), notes[0]!], 4 * 4 * s16, big ? 2200 : 1100), b(bar), 0.4, 0, 0.5);
        m.add(epiano(melody[bar % 8]!, 2 * 4 * s16 * 0.9, 0.7), b(bar, 0), 0.32, 0.25, 0.6);
        if (!big) continue;
        for (let k = 0; k < 16; k += 2) m.add(bass(reg(root, 33), 1.6 * s16, 500), b(bar, k), 0.35, 0, 0.05);
        m.add(tom(reg(root, 40)), b(bar, 0), 0.7, -0.2, 0.3);
        m.add(tom(reg(root, 40) + 5), b(bar, 8), 0.55, 0.2, 0.3);
        if (bar % 4 === 0) {
          m.add(kick(1.3, 3.5), b(bar, 0), 0.55, 0, 0.6);
          m.add(snare(150), b(bar, 0), 0.25, 0, 0.8);
        }
      }
    },
  },
  {
    id: "em-sunday-market",
    title: "Sunday Market",
    moods: ["upbeat", "pop", "acoustic", "chill"],
    bpm: 112,
    bars: 52,
    build(m, b, s16) {
      const prog: Array<[number, "maj" | "min"]> = [
        [55, "maj"],
        [50, "maj"],
        [52, "min"],
        [48, "maj"],
      ];
      for (let bar = 0; bar < this.bars; bar++) {
        const [root, kind] = prog[bar % 4]!;
        const notes = chord(root, kind);
        // Strummed plucks in 8ths, alternating "down/up" pans.
        for (let k = 0; k < 8; k++) {
          const strum = notes.map((n, j) => ({ n: n + (k % 2 ? 12 : 0), d: j * 0.012 }));
          for (const s of strum) m.add(pluck(s.n, 0.22, 0.45), b(bar, k * 2) + s.d, 0.17, k % 2 ? 0.4 : -0.4, 0.15);
        }
        m.add(pad(notes, 4 * 4 * s16, 1200), b(bar), 0.16, 0, 0.3);
        if (bar < 4) continue;
        m.add(kick(0.9, 8), b(bar, 0), 0.7);
        m.add(kick(0.9, 8), b(bar, 8), 0.6);
        m.add(kick(0.9, 8), b(bar, 10), 0.45);
        m.add(clap(), b(bar, 4), 0.42, 0, 0.12);
        m.add(clap(), b(bar, 12), 0.42, 0, 0.12);
        for (let k = 0; k < 16; k++) m.add(shaker(), b(bar, k), k % 2 ? 0.22 : 0.12, 0.35);
        for (const k of [0, 6, 8, 14]) m.add(bass(reg(root, 36), 1.7 * s16, 600), b(bar, k), 0.5);
      }
    },
  },
  {
    id: "em-wobble-walk",
    title: "Wobble Walk",
    moods: ["quirky", "funny", "upbeat"],
    bpm: 104,
    bars: 48,
    build(m, b, s16) {
      const prog: Array<[number, "maj" | "min"]> = [
        [48, "maj"],
        [57, "min"],
        [53, "maj"],
        [55, "maj"],
      ];
      const tune = [72, 76, 79, 76, 74, 77, 81, 77, 72, 76, 79, 84, 83, 79, 74, 71];
      for (let bar = 0; bar < this.bars; bar++) {
        const [root, kind] = prog[bar % 4]!;
        const notes = chord(root, kind);
        // Pizzicato chords on the offbeats, bouncy octave bass on the beats.
        for (const k of [2, 6, 10, 14]) for (const n of notes) m.add(pluck(n + 12, 0.08, 0.7, 0.985), b(bar, k), 0.12, 0.3, 0.1);
        for (let q = 0; q < 4; q++) m.add(bass(reg(root, 36) + (q % 2 ? 12 : 0), 0.6 * 4 * s16 * 0.5, 1200), b(bar, q * 4), 0.55);
        if (bar < 2) continue;
        m.add(kick(0.8, 9), b(bar, 0), 0.6);
        m.add(kick(0.8, 9), b(bar, 8), 0.55);
        m.add(snare(220), b(bar, 4), 0.32);
        m.add(snare(220), b(bar, 12), 0.32);
        for (const k of [3, 7, 11, 15]) m.add(rim(), b(bar, k), 0.3, -0.4);
        if (bar >= 8 && bar % 8 < 6) for (let k = 0; k < 4; k++) m.add(lead(tune[(bar % 4) * 4 + k]!, 3.2 * s16), b(bar, k * 4), 0.4, -0.1, 0.25);
      }
    },
  },
  {
    id: "em-drift",
    title: "Drift",
    moods: ["phonk", "drift", "car", "aggressive", "energetic", "hype", "trap", "workout"],
    bpm: 130,
    bars: 48,
    build(m, b, s16) {
      // C# minor: the riff walks the minor pentatonic, the 808 follows i - VI - VII - v and slides into each change.
      const roots = [37, 33, 35, 32];
      const riff = [73, 76, 73, 80, 78, 76, 73, 71, 73, 76, 73, 80, 83, 80, 78, 76];
      const hit = [0, 3, 6, 8, 10, 12, 14];
      for (let bar = 0; bar < this.bars; bar++) {
        const intro = bar < 4;
        const breakdown = bar >= 28 && bar < 32;
        const root = roots[Math.floor(bar / 2) % 4]!;
        const next = roots[(Math.floor(bar / 2) + 1) % 4]!;
        // The cowbell riff: syncopated hits, the second half of the phrase an octave-lift answer.
        hit.forEach((k, n) => {
          const note = riff[((bar % 2) * 8 + n) % 16]!;
          m.add(cowbell(note), b(bar, k), intro ? 0.22 : 0.3, n % 2 ? 0.25 : -0.25, 0.18);
        });
        if (intro || breakdown) {
          if (bar === 3 || bar === 31) for (let k = 0; k < 16; k++) m.add(hat(), b(bar, k), 0.12 + k * 0.012, 0.15);
          continue;
        }
        // Half-time drums: kick on 1 and the "and" of 2, clap and snare on 3.
        m.add(kick(1.2, 8), b(bar, 0), 0.72);
        m.add(kick(1.0, 9), b(bar, 6), 0.55);
        if (bar % 2 === 1) m.add(kick(1.0, 9), b(bar, 11), 0.45);
        m.add(clap(), b(bar, 8), 0.62, 0, 0.14);
        m.add(snare(190), b(bar, 8), 0.38);
        // Hats in 8ths, with a 32nd-note roll closing every other bar.
        for (let k = 0; k < 16; k += 2) m.add(hat(), b(bar, k), 0.36, 0.2);
        if (bar % 2 === 1) for (let k = 0; k < 8; k++) m.add(hat(), b(bar, 12) + k * s16 * 0.5, 0.26 + k * 0.015, -0.2);
        if (bar % 8 === 7) m.add(hat(true), b(bar, 14), 0.3, 0.3);
        // The 808: one long note per two bars, sliding into the next root at the end of the second bar.
        if (bar % 2 === 0) m.add(glide808(reg(root, 30), reg(next, 30), 7.6 * 4 * s16 * 0.25), b(bar, 0), 0.95);
      }
    },
  },
];

/** A tuned 808-style cowbell: two square waves a fifth-ish apart through a band-pass, a short metallic decay. */
function cowbell(note: number, dur = 0.22): Float32Array {
  const out = new Float32Array(len(dur + 0.08));
  const f1 = midi(note);
  const f2 = f1 * 1.4829;
  const bp = new Biquad("bp", Math.min(5200, f1 * 2.4), 1.4);
  let p1 = 0;
  let p2 = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    p1 = (p1 + f1 / SR) % 1;
    p2 = (p2 + f2 / SR) % 1;
    const sq = (p1 < 0.5 ? 1 : -1) * 0.6 + (p2 < 0.5 ? 1 : -1) * 0.4;
    const env = Math.min(1, t / 0.002) * (Math.exp(-t * 26) * 0.75 + Math.exp(-t * 7) * 0.25) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.06) : 1);
    out[i] = bp.run(sq) * env * 1.8;
  }
  return out;
}

/** An 808 that glides from one note to the next over its last quarter (the phonk slide). */
function glide808(from: number, to: number, dur: number): Float32Array {
  const out = new Float32Array(len(dur + 0.05));
  const fa = midi(from);
  const fb = midi(to);
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const k = Math.min(1, Math.max(0, (t - dur * 0.72) / (dur * 0.26)));
    const f = fa * Math.pow(fb / fa, k * k * (3 - 2 * k));
    ph += (TAU * f * (1 + 0.5 * Math.exp(-t * 40))) / SR;
    const env = Math.min(1, t / 0.004) * Math.exp(-t * 0.9) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.05) : 1);
    out[i] = Math.tanh(Math.sin(ph) * 3.2) * env * 0.85;
  }
  return out;
}

function sine(note: number, dur: number, gain = 1): Float32Array {
  const out = new Float32Array(len(dur + 0.05));
  const f = midi(note);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    out[i] = Math.sin(TAU * f * t) * Math.min(1, t / 0.01) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.05) : 1) * gain;
  }
  return out;
}

function sumBufs(bufs: Float32Array[]): Float32Array {
  const out = new Float32Array(Math.max(...bufs.map((x) => x.length)));
  for (const x of bufs) for (let i = 0; i < x.length; i++) out[i] = out[i]! + x[i]!;
  return out;
}

/* ---------------- write ---------------- */

mkdirSync(OUT, { recursive: true });
const manifestPath = path.join(OUT, "manifest.json");
const existing = existsSync(manifestPath) ? ((JSON.parse(readFileSync(manifestPath, "utf8")) as { tracks?: Array<{ id: string }> }).tracks ?? []) : [];
const ours = new Set(SONGS.map((s) => s.id));
const tracks: unknown[] = existing.filter((t) => !ours.has(t.id));

// ONLY=id[,id]: make just these tracks and keep the rest of the manifest as it is (no rewrite of the other files).
const only = process.env.ONLY ? new Set(process.env.ONLY.split(",")) : null;
for (const song of SONGS) {
  if (only && !only.has(song.id)) {
    const kept = existing.find((t) => t.id === song.id);
    if (kept) tracks.push(kept);
    continue;
  }
  seed = song.id.length * 9973;
  const beat = 60 / song.bpm;
  const s16 = beat / 4;
  const seconds = song.bars * 4 * beat;
  const mix = new Mix(seconds);
  const b = (bar: number, step = 0) => bar * 4 * beat + step * s16;
  const t0 = Date.now();
  song.build(mix, b, s16);
  const file = path.join(OUT, `${song.id}.m4a`);
  master(mix, file);
  tracks.push({
    id: song.id,
    file: `${song.id}.m4a`,
    title: song.title,
    moods: song.moods,
    bpm: song.bpm,
    offset: 0,
    duration: Math.round(seconds * 1000) / 1000,
    license: "Made by KivoEdit (scripts/make-music.ts): royalty-free, no attribution needed",
  });
  console.log(`[music] ${song.title.padEnd(14)} ${song.bpm} bpm · ${seconds.toFixed(1)}s · ${((Date.now() - t0) / 1000).toFixed(1)}s to make`);
}

writeFileSync(manifestPath, JSON.stringify({ tracks }, null, 2) + "\n");
console.log(`[music] wrote ${SONGS.length} tracks to ${path.relative(process.cwd(), OUT)}`);
