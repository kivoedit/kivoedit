import { Biquad, SR, between, glide, mixInto, panGains, pinkNoise, place, polyBlep, reverb, reverse, samples, smooth, soft, stereo, whiteNoise, type FilterType, type Stereo } from "./dsp";
import type { SoundCategory } from "./sfx-catalog";

/**
 * KivoEdit's built-in sound library, designed in code: layered, stereo sounds with room tails (ours, CC0). It is the
 * floor every edit can rely on with no keys and no downloads. A recorded or AI-generated library (Freesound CC0 or
 * ElevenLabs, built by scripts/sfx-library.ts) takes over every category it covers.
 */

type Mono = Float32Array;
type Shape = "sine" | "saw" | "square" | "tri";

const extend = (st: Stereo, tail: number): Stereo => {
  const n = st.L.length + samples(tail);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  L.set(st.L);
  R.set(st.R);
  return { L, R };
};

/** Decay envelope with a short attack (seconds). */
const decay =
  (k: number, attack = 0.0015) =>
  (t: number) =>
    Math.exp(-t * k) * Math.min(1, t / attack);

/** A tone with a pitch curve and an amplitude curve (mono). */
function tone(seconds: number, freq: number | ((t: number) => number), amp: (t: number) => number, shape: Shape = "sine"): Mono {
  const n = samples(seconds);
  const out = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = typeof freq === "number" ? freq : freq(t);
    const dt = Math.min(0.49, f / SR);
    ph += dt;
    if (ph >= 1) ph -= 1;
    let v: number;
    if (shape === "sine") v = Math.sin(2 * Math.PI * ph);
    else if (shape === "saw") v = 2 * ph - 1 - polyBlep(ph, dt);
    else if (shape === "square") v = (ph < 0.5 ? 1 : -1) + polyBlep(ph, dt) - polyBlep((ph + 0.5) % 1, dt);
    else v = 1 - 4 * Math.abs(ph - 0.5);
    out[i] = v * amp(t);
  }
  return out;
}

/** A burst of (optionally filtered) noise. */
function burst(seconds: number, r: () => number, filter: [FilterType, number, number] | null, amp: (t: number) => number, pink = false): Mono {
  const n = samples(seconds);
  const out = new Float32Array(n);
  const src = pink ? pinkNoise(r) : whiteNoise(r);
  const f = filter ? new Biquad(filter[0], filter[1], filter[2]) : null;
  for (let i = 0; i < n; i++) {
    const x = src();
    out[i] = (f ? f.run(x) : x) * amp(i / SR);
  }
  return out;
}

function filtered(src: Mono, type: FilterType, f: number, q = 0.707): Mono {
  const b = new Biquad(type, f, q);
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i++) out[i] = b.run(src[i]!);
  return out;
}

/** Sum of mono layers [signal, gain, offset seconds]. */
function layers(seconds: number, ...parts: Array<[Mono, number, number?]>): Mono {
  const out = new Float32Array(samples(seconds));
  for (const [sig, g, at = 0] of parts) {
    const o = Math.round(at * SR);
    for (let i = 0; i < sig.length && o + i < out.length; i++) if (o + i >= 0) out[o + i]! += sig[i]! * g;
  }
  return out;
}

/** An FM bell: a carrier modulated at an inharmonic ratio, the brightness fading faster than the tone. */
function bell(seconds: number, fc: number, o: { ratio?: number; index?: number; indexDecay?: number; decay?: number; partials?: Array<[number, number, number]> } = {}): Mono {
  const n = samples(seconds);
  const out = new Float32Array(n);
  const ratio = o.ratio ?? 1.4;
  const i0 = o.index ?? 3;
  const kd = o.indexDecay ?? 5;
  const ad = o.decay ?? 2.6;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let v = Math.sin(2 * Math.PI * fc * t + i0 * Math.exp(-t * kd) * Math.sin(2 * Math.PI * fc * ratio * t)) * Math.exp(-t * ad);
    for (const [mult, a, d] of o.partials ?? []) v += Math.sin(2 * Math.PI * fc * mult * t) * a * Math.exp(-t * d);
    out[i] = v * Math.min(1, t / 0.002);
  }
  return out;
}

/** A moving band of noise, the core of every whoosh: its centre, level and pan follow curves over x = 0..1. */
function noiseSweep(o: {
  seconds: number;
  r: () => number;
  centre: (x: number) => number;
  q: number;
  amp: (x: number) => number;
  pan?: (x: number) => number;
  width?: number;
  whistle?: number;
  lowpass?: number;
}): Stereo {
  const out = stereo(o.seconds);
  const n = out.L.length;
  const common = pinkNoise(o.r);
  const sideL = pinkNoise(o.r);
  const sideR = pinkNoise(o.r);
  const w = o.width ?? 0.35;
  const bl = new Biquad();
  const br = new Biquad();
  const ll = new Biquad();
  const lr = new Biquad();
  const wh = new Biquad();
  for (let i = 0; i < n; i++) {
    const x = i / n;
    if (i % 32 === 0) {
      const f = o.centre(x);
      bl.set("bandpass", f, o.q);
      br.set("bandpass", f * 1.04, o.q);
      ll.set("lowpass", f * (o.lowpass ?? 2.4), 0.6);
      lr.set("lowpass", f * (o.lowpass ?? 2.4) * 1.04, 0.6);
      wh.set("bandpass", f * 1.6, 9);
    }
    const c = common();
    const a = o.amp(x);
    const t = o.whistle ? wh.run(c) * o.whistle * 3 : 0;
    const l = ll.run(bl.run(c * (1 - w) + sideL() * w)) + t;
    const rr = lr.run(br.run(c * (1 - w) + sideR() * w)) + t;
    const [gl, gr] = panGains(o.pan ? o.pan(x) : 0);
    out.L[i] = l * a * gl;
    out.R[i] = rr * a * gr;
  }
  return out;
}

const hump = (p: number, rise = 1.8, fall = 1.4) => (x: number) => (x < p ? Math.pow(x / p, rise) : Math.pow(Math.max(0, 1 - (x - p) / (1 - p)), fall));
const arc = (p: number, lo: number, hi: number, end: number) => (x: number) => (x < p ? glide(lo, hi, Math.pow(x / p, 1.3)) : glide(hi, end, (x - p) / (1 - p)));
const sweepPan = (a: number, b: number) => (x: number) => a + (b - a) * smooth(x);

/** Room tail of `dry` only (not the dry sound itself), added to `st`. */
function tailOf(st: Stereo, dry: Mono | Stereo, o: { room: number; damp?: number; wet: number; lowCut?: number }) {
  const t = stereo(st.L.length / SR);
  if (dry instanceof Float32Array) place(t, dry, 0);
  else mixInto(t, dry, 0);
  reverb(t, { ...o, dry: 0 });
  mixInto(st, t, 0);
}

function mono(st: Stereo, m: Mono, gain = 1, pan = 0, at = 0) {
  place(st, m, at, gain, pan);
  return st;
}

interface Design {
  variants: number;
  make: (r: () => number, v: number) => Stereo;
}

const NOTE = { C5: 523.25, E5: 659.25, G5: 783.99, C6: 1046.5, G4: 392, B4: 493.88, D5: 587.33, B5: 987.77, E6: 1318.51, G6: 1567.98, A6: 1760, C7: 2093, E7: 2637.02 };

/** Categories without a design here (zoom-in, countup…) fall back to a related one (CATEGORY[c].fallback). */
export const DESIGNS: Partial<Record<SoundCategory, Design>> = {
  whoosh: {
    variants: 4,
    make: (r, v) => {
      const sec = [0.62, 0.78, 0.55, 0.9][v]!;
      const p = [0.6, 0.55, 0.64, 0.5][v]!;
      const st = extend(noiseSweep({ seconds: sec, r, centre: arc(p, between(r, 160, 260), between(r, 2400, 4200) + v * 250, between(r, 450, 800)), q: 1.1, amp: hump(p, 1.9, 1.3), pan: sweepPan(-0.75, 0.75), whistle: 0.25 + 0.08 * v, width: 0.35 }), 0.6);
      reverb(st, { room: 0.45, damp: 0.6, wet: 0.14 });
      return st;
    },
  },
  swoosh: {
    variants: 3,
    make: (r, v) => {
      const sec = 0.3 + 0.05 * v;
      const st = extend(noiseSweep({ seconds: sec, r, centre: arc(0.45, between(r, 800, 1100), 5600 + 700 * v, between(r, 2000, 2800)), q: 1.4, amp: hump(0.45, 1.6, 1.2), pan: sweepPan(-0.5, 0.5), whistle: 0.15, width: 0.3 }), 0.35);
      reverb(st, { room: 0.3, damp: 0.5, wet: 0.1 });
      return st;
    },
  },
  "whoosh-deep": {
    variants: 2,
    make: (r, v) => {
      const sec = 1.15 + 0.25 * v;
      const p = 0.55;
      const st = extend(noiseSweep({ seconds: sec, r, centre: arc(p, 80, 1000 + 200 * v, 150), q: 0.8, amp: hump(p, 2, 1.2), pan: sweepPan(-0.6, 0.6), whistle: 0.1, lowpass: 1.8 }), 1);
      const env = hump(p, 2, 1.2);
      mono(st, tone(sec, (t) => 40 + 28 * Math.sin(Math.PI * Math.min(1, t / sec)), (t) => env(t / sec) * 0.5), 1);
      reverb(st, { room: 0.85, damp: 0.7, wet: 0.24 });
      return st;
    },
  },
  swipe: {
    variants: 2,
    make: (r, v) => {
      const sec = 0.17 + 0.04 * v;
      const st = extend(noiseSweep({ seconds: sec, r, centre: (x) => glide(1600, 7500, x), q: 0.9, amp: (x) => Math.pow(Math.sin(Math.PI * x), 1.6), pan: sweepPan(-0.4, 0.4), width: 0.25 }), 0.15);
      reverb(st, { room: 0.2, wet: 0.06 });
      return st;
    },
  },
  riser: {
    variants: 3,
    make: (r, v) => {
      const sec = [1.2, 2.0, 3.0][v]!;
      const st = stereo(sec + 0.9);
      const n = samples(sec);
      const hpL = new Biquad();
      const hpR = new Biquad();
      const lpL = new Biquad();
      const lpR = new Biquad();
      const nl = whiteNoise(r);
      const nr = whiteNoise(r);
      let trem = 0;
      const ph = [0, 0.33, 0.66];
      const det = [1, 1.006, 0.994];
      for (let i = 0; i < n; i++) {
        const x = i / n;
        if (i % 32 === 0) {
          const c = glide(250, 9000, Math.pow(x, 1.3));
          hpL.set("highpass", c, 0.8);
          hpR.set("highpass", c * 1.05, 0.8);
          const lc = glide(500, 8000, Math.pow(x, 1.4));
          lpL.set("lowpass", lc, 1.2);
          lpR.set("lowpass", lc * 1.03, 1.2);
        }
        trem += (3 + 15 * Math.pow(x, 1.5)) / SR;
        const na = Math.pow(x, 2.2) * (0.65 + 0.35 * Math.sin(2 * Math.PI * trem));
        const f = glide(98, 392 * (1 + 0.12 * v), Math.pow(x, 1.6));
        let sl = 0;
        let sr = 0;
        for (let k = 0; k < 3; k++) {
          const dt = (f * det[k]!) / SR;
          ph[k] = (ph[k]! + dt) % 1;
          const s = 2 * ph[k]! - 1 - polyBlep(ph[k]!, dt);
          if (k !== 2) sl += s;
          if (k !== 1) sr += s;
        }
        const sa = Math.pow(x, 2.5) * 0.35;
        const fade = x > 0.985 ? (1 - x) / 0.015 : 1;
        st.L[i] = (hpL.run(nl()) * na * 0.9 + lpL.run(sl) * sa) * fade;
        st.R[i] = (hpR.run(nr()) * na * 0.9 + lpR.run(sr) * sa) * fade;
      }
      reverb(st, { room: 0.6, damp: 0.5, wet: 0.18 });
      return st;
    },
  },
  swell: {
    variants: 2,
    make: (r, v) => {
      // A reversed cymbal: it swells and stops dead on the cut.
      const rev = reverse(DESIGNS.crash!.make(r, v));
      const keep = Math.min(rev.L.length, samples(1.1 + 0.4 * v));
      return { L: rev.L.slice(rev.L.length - keep), R: rev.R.slice(rev.R.length - keep) };
    },
  },
  impact: {
    variants: 3,
    make: (r, v) => {
      const sec = 1.8;
      const st = stereo(sec);
      const sub = tone(sec, (t) => (v === 1 ? 33 : 40) + 30 * Math.exp(-t * 9), decay(v === 1 ? 3.4 : 4.8, 0.002));
      for (let i = 0; i < sub.length; i++) sub[i] = soft(sub[i]!, 1.8) * 0.85;
      const body = tone(0.45, (t) => 55 + 150 * Math.exp(-t * 32), decay(13));
      const trans = burst(0.12, r, ["lowpass", 5200, 0.7], decay(55));
      const crack = burst(0.05, r, ["highpass", 3000, 0.7], decay(150));
      const parts: Array<[Mono, number, number?]> = [
        [sub, 1],
        [body, 0.75],
        [trans, 0.6],
        [crack, 0.35],
      ];
      if (v === 2) [523, 1129, 1871, 2731].forEach((f, k) => parts.push([tone(1.2, f, decay(5 + 2 * k)), 0.07]));
      mono(st, layers(sec, ...parts));
      tailOf(st, layers(sec, [body, 0.6], [trans, 0.9], [crack, 0.4]), { room: 0.75, damp: 0.7, wet: 0.5, lowCut: 250 });
      return st;
    },
  },
  boom: {
    variants: 2,
    make: (r, v) => {
      const sec = 3.2;
      const st = stereo(sec);
      const sub = tone(sec, (t) => (v ? 27 : 31) + 24 * Math.exp(-t * 2.6), decay(v ? 1.5 : 1.9, 0.004));
      for (let i = 0; i < sub.length; i++) sub[i] = soft(sub[i]!, 2.2);
      const air = burst(1.2, r, ["lowpass", 700, 0.7], decay(5, 0.004), true);
      const hit = burst(0.08, r, ["lowpass", 2500, 0.7], decay(60));
      mono(st, layers(sec, [sub, 0.9], [air, 0.9], [hit, 0.4]));
      tailOf(st, layers(sec, [air, 1], [hit, 0.6]), { room: 0.92, damp: 0.6, wet: 0.6, lowCut: 120 });
      return st;
    },
  },
  "bass-drop": {
    variants: 2,
    make: (r, v) => {
      const sec = 2;
      const st = stereo(sec);
      const s = tone(sec, (t) => glide(v ? 120 : 150, 30, t / (v ? 1.2 : 0.95)), decay(v ? 1 : 1.25, 0.003));
      for (let i = 0; i < s.length; i++) s[i] = soft(s[i]!, 2.4);
      mono(st, layers(sec, [s, 0.9], [burst(0.03, r, ["highpass", 2000, 0.7], decay(400)), 0.3]));
      return st;
    },
  },
  thump: {
    variants: 2,
    make: (r, v) => {
      const st = stereo(0.6);
      mono(st, layers(0.6, [tone(0.6, (t) => (v ? 45 : 52) + 170 * Math.exp(-t * 40), decay(v ? 8 : 11)), 0.9], [burst(0.03, r, ["highpass", 1500, 0.7], decay(300)), 0.25]));
      tailOf(st, burst(0.03, r, ["highpass", 800, 0.7], decay(200)), { room: 0.4, wet: 0.2 });
      return st;
    },
  },
  explosion: {
    variants: 1,
    make: (r) => {
      const sec = 3.6;
      const st = stereo(sec);
      const sub = tone(sec, (t) => 38 + 40 * Math.exp(-t * 6), decay(1.7, 0.003));
      const rumble = new Float32Array(samples(3));
      const lp = new Biquad();
      const pn = pinkNoise(r);
      for (let i = 0; i < rumble.length; i++) {
        const t = i / SR;
        if (i % 32 === 0) lp.set("lowpass", glide(3500, 220, t / 2.5), 0.7);
        rumble[i] = soft(lp.run(pn()) * 3, 2) * Math.exp(-t * 1.4) * Math.min(1, t / 0.005);
      }
      mono(st, layers(sec, [sub, 0.8], [rumble, 1]));
      for (let t = 0.02; t < 2.2; t += 0.004) {
        if (r() < 0.06 * Math.exp(-t * 1.6)) place(st, burst(0.02, r, ["highpass", 1500, 0.7], decay(250)), t, between(r, 0.2, 0.5), between(r, -0.8, 0.8));
      }
      reverb(st, { room: 0.85, damp: 0.6, wet: 0.25 });
      return st;
    },
  },
  pop: {
    variants: 3,
    make: (r, v) => {
      const s = [1, 0.8, 1.25][v]!;
      const st = stereo(0.35);
      mono(st, layers(0.2, [tone(0.18, (t) => 240 * s + 950 * s * Math.exp(-t * 55), decay(42)), 1], [burst(0.012, r, ["bandpass", 3500, 1.2], decay(900)), 0.25]));
      reverb(st, { room: 0.2, wet: 0.05 });
      return st;
    },
  },
  bubble: {
    variants: 2,
    make: (r, v) => {
      const st = stereo(0.4);
      const b = (k: number) => tone(0.15, (t) => (360 + 950 * (1 - Math.exp(-t * 42))) * k, decay(30));
      mono(st, b(1));
      if (v) mono(st, b(1.25), 0.7, 0.15, 0.06);
      reverb(st, { room: 0.25, wet: 0.08 });
      return st;
    },
  },
  click: {
    variants: 2,
    make: (r, v) => {
      const hi = v ? 3200 : 4200;
      const st = stereo(0.18);
      const press = layers(0.04, [burst(0.02, r, ["bandpass", hi, 1.5], decay(1200)), 1], [tone(0.03, v ? 2000 : 2600, decay(380)), 0.3], [tone(0.03, 900, decay(260)), 0.15]);
      const release = layers(0.04, [burst(0.02, r, ["bandpass", hi * 1.25, 1.5], decay(1400)), 0.5], [tone(0.03, v ? 2400 : 3100, decay(420)), 0.2]);
      mono(st, press);
      mono(st, release, 1, 0, 0.055);
      reverb(st, { room: 0.15, wet: 0.04 });
      return st;
    },
  },
  tick: {
    variants: 2,
    make: (r, v) => {
      const f = v ? 1400 : 1900;
      const st = stereo(0.12);
      mono(st, layers(0.08, [burst(0.06, r, ["bandpass", f, 5], decay(110)), 1], [tone(0.06, f, decay(70)), 0.5], [tone(0.05, f * 2, decay(140)), 0.15]));
      return st;
    },
  },
  typing: {
    variants: 2,
    make: (r, v) => {
      const sec = v ? 1.5 : 1;
      const st = stereo(sec + 0.15);
      let t = 0.01;
      let k = 0;
      while (t < sec - 0.05) {
        const space = ++k % 6 === 0;
        const key = layers(0.08, [burst(0.05, r, ["bandpass", space ? 1400 : between(r, 2200, 4200), 1.8], decay(space ? 140 : 230)), between(r, 0.55, 0.9)], [tone(0.05, between(r, 380, 650), decay(140)), 0.25], [burst(0.02, r, ["bandpass", 3600, 2], decay(500)), 0.3, 0.03]);
        place(st, key, t, 1, between(r, -0.15, 0.15));
        t += between(r, 0.065, 0.14);
      }
      reverb(st, { room: 0.3, wet: 0.06 });
      return st;
    },
  },
  ding: {
    variants: 2,
    make: (_r, v) => {
      const st = stereo(1.9);
      mono(st, bell(1.8, v ? NOTE.G6 : NOTE.E6, { ratio: 1.4, index: 2.2, indexDecay: 6, decay: 2.4, partials: [[2.0, 0.18, 3.5], [2.76, 0.08, 5]] }), 0.9);
      reverb(st, { room: 0.5, wet: 0.18 });
      return st;
    },
  },
  chime: {
    variants: 2,
    make: (r, v) => {
      const st = stereo(2.2);
      const scale = [NOTE.C7, 2349.32, NOTE.E7, 3135.96, 3520, 4186.01, 4698.64];
      let t = 0;
      for (let k = 0; k < 6 + v; k++) {
        const f = scale[Math.min(scale.length - 1, Math.floor(k * (scale.length / (6 + v))))]!;
        place(st, bell(0.9, f, { ratio: 2.01, index: 0.8, indexDecay: 9, decay: 6, partials: [[2.76, 0.12, 9]] }), t, between(r, 0.35, 0.6), between(r, -0.6, 0.6));
        t += between(r, 0.05, 0.09);
      }
      place(st, burst(1.2, r, ["highpass", 7000, 0.7], (x) => Math.min(1, x / 0.05) * Math.exp(-x * 3)), 0, 0.06, 0);
      reverb(st, { room: 0.7, wet: 0.32 });
      return st;
    },
  },
  shine: {
    variants: 2,
    make: (r, v) => {
      const st = stereo(1.2);
      mono(st, tone(0.6, (t) => glide(1800, 5200 + 600 * v, t / 0.18), decay(6, 0.004)), 0.35);
      for (let k = 0; k < 3; k++) place(st, bell(0.6, between(r, 4000, 6200), { ratio: 2.01, index: 0.6, decay: 7 }), between(r, 0.05, 0.25), 0.3, between(r, -0.5, 0.5));
      reverb(st, { room: 0.65, wet: 0.3 });
      return st;
    },
  },
  success: {
    variants: 2,
    make: (_r, v) => {
      const notes = v ? [NOTE.G4, NOTE.B4, NOTE.D5, 783.99] : [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6];
      const st = stereo(1.8);
      notes.forEach((f, k) => {
        const last = k === notes.length - 1;
        const len = last ? 1.2 : 0.3;
        const lp = new Biquad();
        const saw = tone(len, f, decay(last ? 2.2 : 5, 0.003), "saw");
        const sq = tone(len, f * 2, decay(last ? 2.6 : 6, 0.003), "square");
        const pluck = new Float32Array(saw.length);
        for (let i = 0; i < saw.length; i++) {
          if (i % 32 === 0) lp.set("lowpass", 800 + 6000 * Math.exp((-i / SR) * 9), 0.9);
          pluck[i] = lp.run(saw[i]! * 0.6 + sq[i]! * 0.25);
        }
        place(st, layers(len, [pluck, 1], [tone(len, f * 2, decay(last ? 2 : 6)), 0.2]), k * 0.075, 0.8, k % 2 ? 0.15 : -0.15);
      });
      reverb(st, { room: 0.5, wet: 0.22 });
      return st;
    },
  },
  error: {
    variants: 2,
    make: (_r, v) => {
      const st = stereo(0.7);
      if (v === 0) {
        const gate = (t: number) => Math.min(1, t / 0.005) * (t < 0.38 ? 1 : Math.max(0, 1 - (t - 0.38) / 0.05));
        mono(st, filtered(layers(0.45, [tone(0.45, 120, gate, "square"), 0.5], [tone(0.45, 126.5, gate, "square"), 0.5]), "lowpass", 1600, 0.7));
      } else {
        const vib = (f: number) => (t: number) => f * (1 + 0.01 * Math.sin(2 * Math.PI * 6 * t));
        const env = (len: number) => (t: number) => Math.min(1, t / 0.01) * (t < len - 0.04 ? 1 : Math.max(0, (len - t) / 0.04));
        mono(st, filtered(layers(0.5, [tone(0.17, vib(466.16), env(0.17), "tri"), 0.6], [tone(0.25, vib(349.23), env(0.25), "tri"), 0.6, 0.2]), "lowpass", 3000));
      }
      reverb(st, { room: 0.25, wet: 0.08 });
      return st;
    },
  },
  notify: {
    variants: 2,
    make: (_r, v) => {
      const st = stereo(1.3);
      const notes = v ? [NOTE.G6, NOTE.C7, NOTE.E7] : [NOTE.E6, NOTE.A6];
      notes.forEach((f, k) => mono(st, layers(0.9, [tone(0.9, f, decay(9, 0.004)), 1], [tone(0.9, f * 2, decay(12, 0.004)), 0.15]), 0.6, 0, k * (v ? 0.07 : 0.09)));
      reverb(st, { room: 0.4, wet: 0.18 });
      return st;
    },
  },
  coin: {
    variants: 2,
    make: (r, v) => {
      const st = stereo(0.8);
      if (v === 0) {
        const sq = (f: number, k: number) => tone(0.5, f, decay(k, 0.002)).map((x, i) => x + 0.3 * Math.sin(3 * 2 * Math.PI * f * (i / SR)) * Math.exp((-i / SR) * k) + 0.1 * Math.sin(5 * 2 * Math.PI * f * (i / SR)) * Math.exp((-i / SR) * k));
        mono(st, layers(0.6, [sq(NOTE.B5, 30), 0.5], [sq(NOTE.E6, 6), 0.55, 0.07]));
      } else {
        const ping = (k: number) => layers(0.7, ...([3200, 4870, 6930, 8410].map((f, j) => [tone(0.7, f * k, decay(9 + 3 * j)), [1, 0.6, 0.4, 0.25][j]!] as [Mono, number])));
        mono(st, ping(1), 0.4);
        mono(st, ping(1.06), 0.25, 0.2, 0.09);
      }
      reverb(st, { room: 0.35, wet: 0.12 });
      void r;
      return st;
    },
  },
  cash: {
    variants: 1,
    make: (r) => {
      const st = stereo(1.5);
      // "Ka": the drawer's mechanical clack.
      mono(st, layers(0.2, [burst(0.08, r, ["bandpass", 1400, 1.2], decay(45)), 0.5], [tone(0.1, 180, decay(35)), 0.35], [burst(0.06, r, ["bandpass", 900, 1.2], decay(60)), 0.3, 0.04]));
      // "Ching": a bright bell cluster, then coins.
      const ching = layers(1.2, ...([2637, 3951, 5274, 3322].map((f, j) => [bell(1.2, f, { ratio: 1.003, index: 0.3, decay: [3.2, 4, 5, 3.6][j]! }), [1, 0.6, 0.35, 0.4][j]!] as [Mono, number])));
      mono(st, ching, 0.55, 0, 0.09);
      for (let k = 0; k < 14; k++) place(st, tone(0.12, between(r, 4500, 8500), decay(70)), between(r, 0.1, 0.5), between(r, 0.1, 0.22), between(r, -0.6, 0.6));
      reverb(st, { room: 0.45, wet: 0.18 });
      return st;
    },
  },
  shutter: {
    variants: 1,
    make: (r) => {
      const st = stereo(0.4);
      mono(st, layers(0.1, [burst(0.06, r, ["bandpass", 2400, 1], decay(170)), 1], [tone(0.06, 140, decay(60)), 0.5]));
      mono(st, burst(0.06, r, ["bandpass", 3200, 4], (t) => (t < 0.055 ? 0.08 : 0)), 1, 0, 0.005);
      mono(st, layers(0.1, [burst(0.06, r, ["bandpass", 3000, 1], decay(220)), 0.8], [tone(0.06, 220, decay(90)), 0.3]), 1, 0, 0.075);
      reverb(st, { room: 0.25, wet: 0.08 });
      return st;
    },
  },
  glitch: {
    variants: 3,
    make: (r, v) => {
      const sec = 0.42 + 0.08 * v;
      const st = stereo(sec + 0.05);
      let t = 0;
      while (t < sec) {
        const len = between(r, 0.016, 0.06);
        const n = samples(len);
        const seg = new Float32Array(n);
        const kind = Math.floor(r() * 5);
        if (kind === 0) {
          const f = between(r, 180, 2400);
          const q = Math.pow(2, 3 + Math.floor(r() * 3));
          for (let i = 0; i < n; i++) seg[i] = Math.round(Math.sin(2 * Math.PI * f * (i / SR)) * q) / q;
        } else if (kind === 1) seg.set(burst(len, r, ["highpass", 1000, 0.7], () => 1));
        else if (kind === 3) seg.set(tone(len, (x) => glide(3000, 300, x / len), () => 1));
        else if (kind === 4) {
          const hold = 8 + Math.floor(r() * 32);
          let h = 0;
          for (let i = 0; i < n; i++) seg[i] = i % hold === 0 ? (h = r() * 2 - 1) : h;
        }
        const fade = Math.min(48, n >> 1);
        for (let i = 0; i < fade; i++) {
          seg[i]! *= i / fade;
          seg[n - 1 - i]! *= i / fade;
        }
        place(st, seg.map((x) => soft(x, 2)), t, between(r, 0.5, 1), between(r, -0.7, 0.7));
        t += len;
      }
      return st;
    },
  },
  laser: {
    variants: 1,
    make: () => {
      const st = stereo(0.4);
      mono(st, filtered(tone(0.3, (t) => glide(2400, 160, Math.pow(t / 0.3, 0.6)) * (1 + 0.04 * Math.sin(2 * Math.PI * 40 * t)), decay(9, 0.002), "saw"), "lowpass", 5000));
      reverb(st, { room: 0.3, wet: 0.1 });
      return st;
    },
  },
  scratch: {
    variants: 2,
    make: (r, v) => {
      const strokes: Array<[number, number]> = v ? [[0, 0.16], [0.16, 0.3], [0.3, 0.5]] : [[0, 0.22], [0.22, 0.46]];
      const st = stereo(0.6);
      for (const [a, b] of strokes) {
        const n = samples(b - a);
        const seg = new Float32Array(n);
        const bp = new Biquad();
        const bt = new Biquad("bandpass", 1200, 1);
        const wn = whiteNoise(r);
        let ph = 0;
        for (let i = 0; i < n; i++) {
          const s = Math.sin((Math.PI * i) / n);
          if (i % 32 === 0) bp.set("bandpass", 400 + 2600 * s, 2.5);
          const f = 80 + 380 * s;
          ph = (ph + f / SR) % 1;
          seg[i] = (bp.run(wn()) * 2.5 + bt.run(2 * ph - 1) * 0.35) * Math.pow(s, 0.7);
        }
        place(st, seg.map((x) => soft(x, 1.6)), a);
      }
      return st;
    },
  },
  boing: {
    variants: 2,
    make: (_r, v) => {
      const st = stereo(0.85);
      const base = v ? 260 : 170;
      const wob = v ? 14 : 11;
      const f = (t: number) => base * (1 + 0.5 * Math.exp(-t * 3.2) * Math.sin(2 * Math.PI * wob * t)) * (1 + 0.3 * t);
      mono(st, layers(0.8, [tone(0.8, f, decay(3.6, 0.002)), 0.8], [tone(0.8, (t) => f(t) * 2, decay(5, 0.002)), 0.25], [filtered(tone(0.8, f, decay(5, 0.002), "saw"), "lowpass", 1500), 0.15]));
      return st;
    },
  },
  "slide-up": {
    variants: 1,
    make: (r) => slide(r, 420, 1500),
  },
  "slide-down": {
    variants: 1,
    make: (r) => slide(r, 1500, 380),
  },
  heartbeat: {
    variants: 1,
    make: (r) => {
      const st = stereo(0.9);
      const beat = (f: number, g: number) => layers(0.25, [tone(0.25, (t) => f * (1 + 0.3 * Math.exp(-t * 30)), decay(18, 0.004)), g], [burst(0.1, r, ["lowpass", 300, 0.7], decay(40)), 0.2 * g]);
      mono(st, filtered(layers(0.9, [beat(58, 1), 1], [beat(52, 0.8), 1, 0.25]), "lowpass", 300));
      return st;
    },
  },
  drumroll: {
    variants: 1,
    make: (r) => {
      const sec = 1.4;
      const st = stereo(sec + 0.4);
      let t = 0;
      while (t < sec) {
        const x = t / sec;
        place(st, layers(0.12, [burst(0.12, r, ["bandpass", 1900, 0.8], decay(28)), 1], [tone(0.08, 190, decay(40)), 0.4]), t, 0.3 + 0.7 * Math.pow(x, 1.5), between(r, -0.2, 0.2));
        t += 1 / (14 + 12 * x);
      }
      reverb(st, { room: 0.5, wet: 0.16 });
      return st;
    },
  },
  crash: {
    variants: 2,
    make: (r, v) => {
      const sec = 3;
      const st = stereo(sec);
      const n = st.L.length;
      const hl = new Biquad("highpass", 3500 - 500 * v, 0.7);
      const hr = new Biquad("highpass", 3600 - 500 * v, 0.7);
      const bl = new Biquad("bandpass", 7000, 0.7);
      const br = new Biquad("bandpass", 7300, 0.7);
      const nl = whiteNoise(r);
      const nr = whiteNoise(r);
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        const a = Math.min(1, t / 0.002) * Math.exp(-t * (1.5 + 0.4 * v));
        const l = nl();
        const rr = nr();
        st.L[i] = (hl.run(l) * 0.6 + bl.run(l)) * a;
        st.R[i] = (hr.run(rr) * 0.6 + br.run(rr)) * a;
      }
      [3150, 4410, 5890, 7320, 8820].forEach((f, k) => mono(st, tone(sec, f, decay(2 + k * 0.5)), 0.04, (k % 2 ? 0.3 : -0.3)));
      reverb(st, { room: 0.6, wet: 0.16 });
      return st;
    },
  },
  applause: {
    variants: 1,
    make: (r) => {
      const sec = 2.6;
      const st = stereo(sec + 0.5);
      const density = (t: number) => (t < 0.25 ? t / 0.25 : t < 1.6 ? 1 : Math.max(0, 1 - (t - 1.6) / 1));
      for (let t = 0; t < sec; t += 1 / 2400) {
        if (r() < (45 / 2400) * density(t)) place(st, burst(0.06, r, ["bandpass", between(r, 800, 2400), 1.2], decay(60)), t, between(r, 0.4, 1), between(r, -0.8, 0.8));
      }
      reverb(st, { room: 0.6, wet: 0.22 });
      return st;
    },
  },
  stamp: {
    variants: 1,
    make: (r) => {
      const st = stereo(0.45);
      mono(st, layers(0.35, [tone(0.3, (t) => 95 + 150 * Math.exp(-t * 60), decay(22)), 0.8], [burst(0.05, r, ["lowpass", 2000, 0.7], decay(140)), 0.5]));
      tailOf(st, burst(0.05, r, ["lowpass", 2500, 0.7], decay(140)), { room: 0.3, wet: 0.2 });
      return st;
    },
  },
  paper: {
    variants: 2,
    make: (r, v) => {
      const sec = 0.32 + 0.1 * v;
      const st = stereo(sec + 0.1);
      place(st, burst(0.14, r, ["lowpass", 1800, 0.7], (t) => Math.sin(Math.PI * Math.min(1, t / 0.14)), true), 0, 0.7, 0);
      for (let t = 0; t < sec; t += 0.002) {
        if (r() < 0.12 * (1 - t / sec)) place(st, burst(0.012, r, ["bandpass", between(r, 1800, 4200), 1], decay(300)), t, between(r, 0.2, 0.6), between(r, -0.5, 0.5));
      }
      reverb(st, { room: 0.25, wet: 0.08 });
      return st;
    },
  },
  scribble: {
    variants: 2,
    make: (r, v) => {
      const st = stereo(0.75);
      const strokes = v ? [[0, 0.18], [0.24, 0.42], [0.47, 0.62]] : [[0, 0.22], [0.27, 0.5]];
      for (const [a, b] of strokes as Array<[number, number]>) {
        const n = samples(b - a);
        const seg = new Float32Array(n);
        const bp = new Biquad();
        const wn = whiteNoise(r);
        const rate = between(r, 6, 12);
        for (let i = 0; i < n; i++) {
          const t = i / SR;
          if (i % 32 === 0) bp.set("bandpass", 2400 + 800 * Math.sin(2 * Math.PI * rate * t), 1.8);
          seg[i] = bp.run(wn()) * (0.55 + 0.45 * Math.sin(2 * Math.PI * 17 * t) * Math.sin(2 * Math.PI * 5.5 * t)) * Math.sin((Math.PI * i) / n);
        }
        place(st, seg, a, 1, between(r, -0.2, 0.2));
      }
      return st;
    },
  },
};

function slide(r: () => number, from: number, to: number): Stereo {
  const sec = 0.7;
  const st = stereo(sec + 0.2);
  const f = (t: number) => glide(from, to, t / sec) * (1 + 0.015 * Math.sin(2 * Math.PI * 6.5 * t));
  const env = (t: number) => Math.min(1, t / 0.04) * (t < sec - 0.08 ? 1 : Math.max(0, (sec - t) / 0.08));
  const breath = new Float32Array(samples(sec));
  const bp = new Biquad();
  const wn = whiteNoise(r);
  for (let i = 0; i < breath.length; i++) {
    const t = i / SR;
    if (i % 32 === 0) bp.set("bandpass", f(t), 6);
    breath[i] = bp.run(wn()) * env(t);
  }
  mono(st, layers(sec, [tone(sec, f, env), 0.7], [tone(sec, (t) => f(t) * 2, env), 0.1], [breath, 0.3]));
  reverb(st, { room: 0.3, wet: 0.1 });
  return st;
}
