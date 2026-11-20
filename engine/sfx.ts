import { writeFile } from "node:fs/promises";
import { shotDuration, type EDL } from "./types";

/**
 * Sound effects synthesized in code (no sample library, no licensing):
 * whooshes on transitions, pops on text, ticks while numbers count, an impact when they land.
 * Rendered into one stereo WAV that the final pass mixes under the music.
 */
type Kind = "whoosh" | "pop" | "impact" | "tick";
export interface SfxEvent {
  t: number;
  kind: Kind;
  gain?: number;
}

const SR = 48000;

export function sfxEvents(edl: EDL): SfxEvent[] {
  const ev: SfxEvent[] = [];
  let t = 0;
  edl.shots.forEach((s, i) => {
    if (i > 0 && (s.transitionIn === "whip" || s.transitionIn === "zoom" || s.transitionIn === "flash" || s.transitionIn === "glitch")) {
      ev.push({ t: Math.max(0, t - 0.22), kind: "whoosh", gain: s.transitionIn === "flash" ? 0.6 : 0.8 });
    }
    t += shotDuration(s);
  });
  for (const g of edl.graphics ?? []) {
    switch (g.type) {
      case "hook":
      case "cta":
        ev.push({ t: g.start, kind: "pop" });
        break;
      case "callout":
        ev.push({ t: g.start, kind: "whoosh", gain: 0.45 });
        break;
      case "number": {
        const count = Math.min(0.55, (g.end - g.start) * 0.4);
        for (let k = 0; k < 6; k++) ev.push({ t: g.start + (k / 6) * count, kind: "tick", gain: 0.7 });
        ev.push({ t: g.start + count, kind: "impact", gain: 0.8 });
        break;
      }
      case "list":
        (g.items ?? []).forEach((_, i) => ev.push({ t: g.start + 0.3 + i * Math.min(0.5, Math.max(0.25, (g.end - g.start - 1) / Math.max(1, g.items!.length))), kind: "pop", gain: 0.7 }));
        break;
      case "emphasis":
        ev.push({ t: g.start, kind: "impact" });
        break;
    }
  }
  return ev.filter((e) => e.t < edl.duration);
}

/** Deterministic noise so renders are reproducible. */
function noise(seed = 1) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return ((x >>> 0) / 4294967296) * 2 - 1;
  };
}

function synth(kind: Kind, seed: number): Float32Array {
  const rnd = noise(seed);
  if (kind === "whoosh") {
    const n = Math.round(SR * 0.42);
    const out = new Float32Array(n);
    let lp = 0;
    let lp2 = 0;
    for (let i = 0; i < n; i++) {
      const x = i / n;
      const fc = 300 + 5200 * Math.sin(Math.PI * Math.min(1, x * 1.15));
      const a = 1 - Math.exp((-2 * Math.PI * fc) / SR);
      lp += a * (rnd() - lp);
      lp2 += 0.02 * (lp - lp2); // remove rumble
      const env = Math.pow(Math.sin(Math.PI * Math.pow(x, 0.8)), 2);
      out[i] = (lp - lp2) * env * 0.9;
    }
    return out;
  }
  if (kind === "pop") {
    const n = Math.round(SR * 0.1);
    const out = new Float32Array(n);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      phase += (2 * Math.PI * (1150 * Math.exp(-t * 28) + 260)) / SR;
      out[i] = Math.sin(phase) * Math.exp(-t * 38) * 0.55;
    }
    return out;
  }
  if (kind === "impact") {
    const n = Math.round(SR * 0.45);
    const out = new Float32Array(n);
    let phase = 0;
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      phase += (2 * Math.PI * (48 + 70 * Math.exp(-t * 25))) / SR;
      lp += 0.08 * (rnd() - lp);
      out[i] = Math.sin(phase) * Math.exp(-t * 7) * 0.8 + lp * Math.exp(-t * 26) * 0.9;
    }
    return out;
  }
  const n = Math.round(SR * 0.025);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.sin((2 * Math.PI * 2100 * i) / SR) * Math.exp((-i / SR) * 220) * 0.3;
  return out;
}

/** Mix all events into a stereo 16-bit WAV of the edit's length. Returns false if there is nothing to add. */
export async function writeSfxTrack(events: SfxEvent[], duration: number, file: string, gain = 0.5): Promise<boolean> {
  if (!events.length) return false;
  const total = Math.ceil(SR * duration);
  const mix = new Float32Array(total);
  events.forEach((e, idx) => {
    const s = synth(e.kind, idx * 7919 + 1);
    const at = Math.floor(e.t * SR);
    const g = (e.gain ?? 1) * gain;
    for (let i = 0; i < s.length && at + i < total; i++) mix[at + i]! += s[i]! * g;
  });
  const data = Buffer.alloc(total * 4);
  for (let i = 0; i < total; i++) {
    const v = Math.round(Math.tanh(mix[i]!) * 32767);
    data.writeInt16LE(v, i * 4);
    data.writeInt16LE(v, i * 4 + 2);
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(2, 22);
  header.writeUInt32LE(SR, 24);
  header.writeUInt32LE(SR * 4, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  await writeFile(file, Buffer.concat([header, data]));
  return true;
}
