import { dbToGain } from "@/engine/audio-math";
import type { SoundCategory } from "@/engine/sfx-catalog";
import type { SfxPlacement, SoundFile, SoundIndex } from "@/engine/sfx-plan";

/**
 * The preview's sound, mixed live in WebAudio the way the render mixes it (engine/render.ts):
 *  - the clips' own sound, from the video elements, through a light voice chain on talking edits, at the edit's clip
 *    volume;
 *  - the music, from its start point, faded out over the last 1.5 s and ducked under speech (the render's
 *    sidechain compressor, played here from the words' timing);
 *  - the sound effects the shared planner placed (engine/sfx-plan.ts), each at its time, rate, level and pan;
 *  - a limiter on the master.
 * The master loudness step (-14 LUFS) isn't reproduced: the balance between voice, music and effects is.
 */

export interface MusicSetup {
  url: string;
  /** Seconds into the track at the edit's first frame. */
  start: number;
  volume: number;
  duck: boolean;
}

export interface MixSetup {
  talking: boolean;
  originalAudioVolume: number;
  music: MusicSetup | null;
  /** Spans where someone speaks (timeline seconds), for the music's ducking. */
  speech: Array<[number, number]>;
  sfx: SfxPlacement[];
  duration: number;
}

/** The index the sound planner picks from, rebuilt from the server's list (grouped in its order: identical). */
export function soundIndex(sounds: Array<SoundFile>): SoundIndex {
  const byCategory = new Map<SoundCategory, SoundFile[]>();
  for (const s of sounds) {
    const list = byCategory.get(s.category) ?? [];
    list.push(s);
    byCategory.set(s.category, list);
  }
  return { byCategory };
}

const DUCK = dbToGain(-7);

export class PreviewAudio {
  readonly ctx: AudioContext;
  private out: GainNode;
  private voiceIn: GainNode;
  private voiceChain: AudioNode[] = [];
  private voice: GainNode;
  private sfxBus: GainNode;
  private musicEl: HTMLAudioElement;
  private musicVol: GainNode;
  private musicDuck: GainNode;
  private musicFade: GainNode;
  private clips = new Map<HTMLVideoElement, GainNode>();
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private live: AudioScheduledSourceNode[] = [];
  private setup: MixSetup | null = null;
  private urls = new Map<string, string>();

  constructor() {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx({ latencyHint: "interactive" });
    const ctx = this.ctx;
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.1 });
    this.out = new GainNode(ctx, { gain: 1 });
    limiter.connect(this.out).connect(ctx.destination);
    this.voiceIn = new GainNode(ctx);
    this.voice = new GainNode(ctx);
    this.voiceIn.connect(this.voice);
    this.voice.connect(limiter);
    this.sfxBus = new GainNode(ctx);
    this.sfxBus.connect(limiter);
    this.musicEl = new Audio();
    this.musicEl.crossOrigin = "anonymous";
    this.musicEl.preload = "auto";
    this.musicEl.loop = true;
    this.musicVol = new GainNode(ctx);
    this.musicDuck = new GainNode(ctx);
    this.musicFade = new GainNode(ctx);
    ctx.createMediaElementSource(this.musicEl).connect(this.musicVol).connect(this.musicDuck).connect(this.musicFade).connect(limiter);
  }

  /** Route a clip's video element through the mix (silent until it's the shot on screen with its sound kept). */
  attach(el: HTMLVideoElement): void {
    if (this.clips.has(el)) return;
    const g = new GainNode(this.ctx, { gain: 0 });
    this.ctx.createMediaElementSource(el).connect(g).connect(this.voiceIn);
    this.clips.set(el, g);
  }

  /** Turn a clip element's sound on or off with the render's short fades (30 ms in, 40 ms out). */
  clip(el: HTMLVideoElement, on: boolean): void {
    const g = this.clips.get(el);
    if (!g) return;
    const target = on ? 1 : 0;
    if (Math.abs(g.gain.value - target) < 0.001) return;
    const now = this.ctx.currentTime;
    g.gain.cancelScheduledValues(now);
    g.gain.setValueAtTime(g.gain.value, now);
    g.gain.linearRampToValueAtTime(target, now + (on ? 0.03 : 0.04));
  }

  /** Where each sound effect's file is (by sound id). */
  setSoundUrls(urls: Map<string, string>): void {
    this.urls = urls;
  }

  configure(setup: MixSetup): void {
    const old = this.setup;
    this.setup = setup;
    // Talking edits: rumble out and an even level, like the render's podcast chain (its denoise and loudness steps
    // aren't worth the CPU here).
    if (!old || old.talking !== setup.talking) {
      this.voiceIn.disconnect();
      for (const n of this.voiceChain) n.disconnect();
      this.voiceChain = setup.talking
        ? [new BiquadFilterNode(this.ctx, { type: "highpass", frequency: 80 }), new DynamicsCompressorNode(this.ctx, { threshold: -20, ratio: 3, attack: 0.005, release: 0.12, knee: 6 }), new GainNode(this.ctx, { gain: dbToGain(4) })]
        : [];
      let node: AudioNode = this.voiceIn;
      for (const n of this.voiceChain) node = node.connect(n);
      node.connect(this.voice);
    }
    this.voice.gain.value = setup.originalAudioVolume;
    this.musicVol.gain.value = setup.music?.volume ?? 0;
    if (!this.held) this.load(setup);
  }

  /**
   * The sound files wait for the picture: a new player's first frame needs its footage, and the song and effects (a
   * few MB, nothing heard until play) would share the connection with it. Released by the first frame, or by play.
   */
  private held = true;

  release(): void {
    if (!this.held) return;
    this.held = false;
    if (this.setup) this.load(this.setup);
  }

  private load(setup: MixSetup): void {
    const m = setup.music;
    if (m && this.musicEl.src !== new URL(m.url, location.href).href) this.musicEl.src = m.url;
    if (!m) this.musicEl.removeAttribute("src");
    // Effects in use load now, so they're ready when their moment comes.
    for (const p of setup.sfx) void this.buffer(p.id);
  }

  private buffer(id: string): Promise<AudioBuffer | null> {
    let b = this.buffers.get(id);
    if (!b) {
      const url = this.urls.get(id);
      b = url
        ? fetch(url)
            .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
            .then((a) => this.ctx.decodeAudioData(a))
            .catch(() => null)
        : Promise.resolve(null);
      this.buffers.set(id, b);
    }
    return b;
  }

  /** Start the mix at timeline time `t0` (the clock's anchor: ctx time `at`). */
  start(t0: number, at: number): void {
    this.stop();
    this.release();
    const s = this.setup;
    if (!s) return;
    void this.ctx.resume();
    // Music: from where the edit is, ducked under each stretch of speech, faded out at the end.
    if (s.music) {
      this.syncMusic(t0, true);
      void this.musicEl.play().catch(() => undefined);
      const duck = this.musicDuck.gain;
      duck.cancelScheduledValues(0);
      const speaking = s.music.duck && s.speech.some(([a, b]) => t0 >= a && t0 < b);
      duck.setValueAtTime(speaking ? DUCK : 1, at);
      if (s.music.duck) {
        for (const [a, b] of s.speech) {
          if (b <= t0) continue;
          if (a > t0) duck.setTargetAtTime(DUCK, at + (a - t0), 0.008);
          duck.setTargetAtTime(1, at + (b - t0), 0.12);
        }
      }
      const fade = this.musicFade.gain;
      fade.cancelScheduledValues(0);
      const fadeAt = Math.max(0, s.duration - 1.5);
      if (t0 >= s.duration) fade.setValueAtTime(0, at);
      else if (t0 > fadeAt) {
        fade.setValueAtTime(Math.max(0, (s.duration - t0) / 1.5), at);
        fade.linearRampToValueAtTime(0, at + (s.duration - t0));
      } else {
        fade.setValueAtTime(1, at);
        fade.setValueAtTime(1, at + (fadeAt - t0));
        fade.linearRampToValueAtTime(0, at + (s.duration - t0));
      }
    }
    // Sound effects: every one still to come (or still ringing) from here.
    for (const p of s.sfx) {
      void this.buffer(p.id).then((buf) => {
        if (!buf || this.setup !== s) return;
        const len = buf.duration / p.rate;
        if (p.start + len <= t0) return;
        const now = this.ctx.currentTime;
        let when = at + (p.start - t0);
        let offset = 0;
        if (when < now) {
          offset = (now - when) * p.rate;
          when = now;
        }
        if (offset >= buf.duration) return;
        const src = new AudioBufferSourceNode(this.ctx, { buffer: buf, playbackRate: p.rate });
        const gain = new GainNode(this.ctx, { gain: dbToGain(p.gainDb) });
        const pan = new StereoPannerNode(this.ctx, { pan: typeof p.pan === "number" ? p.pan : p.pan.from });
        if (typeof p.pan !== "number") {
          const startAt = when - offset / p.rate;
          pan.pan.setValueAtTime(p.pan.from, startAt);
          pan.pan.linearRampToValueAtTime(p.pan.to, startAt + len);
        }
        src.connect(gain).connect(pan).connect(this.sfxBus);
        src.start(when, offset);
        this.live.push(src);
        src.onended = () => {
          this.live = this.live.filter((x) => x !== src);
        };
      });
    }
  }

  /** Keep the music on the clock (call every frame while playing). */
  syncMusic(t: number, force = false): void {
    const m = this.setup?.music;
    if (!m || this.musicEl.readyState < 1) return;
    const dur = Number.isFinite(this.musicEl.duration) ? this.musicEl.duration : Infinity;
    const want = (m.start + t) % dur;
    if (force || Math.abs(this.musicEl.currentTime - want) > 0.15) this.musicEl.currentTime = want;
  }

  stop(): void {
    for (const src of this.live) {
      try {
        src.stop();
      } catch {
        /* already stopped */
      }
    }
    this.live = [];
    this.musicEl.pause();
    const now = this.ctx.currentTime;
    for (const g of this.clips.values()) {
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(0, now);
    }
  }

  setMuted(muted: boolean): void {
    this.out.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.02);
  }

  destroy(): void {
    this.stop();
    this.musicEl.removeAttribute("src");
    void this.ctx.close().catch(() => undefined);
  }
}
