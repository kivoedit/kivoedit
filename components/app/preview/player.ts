import { buildAss } from "@/engine/captions";
import { DESIGN_INFO, designData, designSfx, isDesign } from "@/engine/design";
import { planSfx, type SoundFile } from "@/engine/sfx-plan";
import { designSound, PALETTES, speechSpans } from "@/engine/sound-design";
import type { EDL } from "@/engine/types";
import type { PreviewData } from "@/lib/preview";
import { PreviewAudio, soundIndex, type MixSetup } from "./audio";
import { CaptionLayer } from "./captions";
import { Compositor, type Frame } from "./gl";
import { hasFrame, onFrame, VideoPool, type Want } from "./media";
import { EmojiLayer, LookLayer } from "./overlays";
import { brollAt, buildScene, emojisAt, footage, frameLength, nextBroll, placeAt, shotLook, type Scene } from "./scene";

/**
 * The live preview's engine: one clock, and every layer drawn from it each frame. It plays an EDL, the same
 * description the render turns into the export, so a change in the editor shows the moment it's made.
 *   picture   footage from the video pool, framed, moved and graded on the GPU (gl.ts)
 *   look      a designed look's words (overlays.ts)
 *   text      captions and graphics by libass (captions.ts)
 *   emojis    (overlays.ts)
 *   sound     clips, music and effects in WebAudio (audio.ts)
 */

export interface PlayerEvents {
  onPlay?: () => void;
  onPause?: () => void;
  onTime?: (t: number) => void;
  /** The first picture is on screen (the footage has loaded). */
  onFirstFrame?: () => void;
}

interface Source {
  url: string;
  hasAudio: boolean;
  width: number;
  height: number;
  fps: number;
}

type DevWindow = Window & { __kivoPreview?: PreviewEngine };

const layer = (el: HTMLElement) => Object.assign(el.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%", pointerEvents: "none" });

export class PreviewEngine {
  private compositor: Compositor;
  /** The edit's frame: the largest box of its shape inside the stage, centred; every layer fills it. */
  private frameEl: HTMLDivElement;
  private glCanvas: HTMLCanvasElement;
  private lookHost: HTMLDivElement;
  private capCanvas: HTMLCanvasElement | null = null;
  private emojiCanvas: HTMLCanvasElement;
  private shots = new VideoPool(4);
  private brolls = new VideoPool(2, true);
  private audio: PreviewAudio;
  private captions: CaptionLayer | null = null;
  private emoji: EmojiLayer;
  private look: LookLayer | null = null;
  private scene: Scene | null = null;
  private sources = new Map<string, Source>();
  private brollUrl: Record<string, string> = {};
  private brollLen = new Map<string, number>();
  private playing = false;
  private anchorT = 0;
  private anchorWall = 0;
  private raf = 0;
  private dirty = true;
  private drawn = false;
  private n = 0;
  private lastEmit = 0;
  private lastSig = "";
  private ro: ResizeObserver;
  private destroyed = false;
  /** A still is being taken: the drawing buffers keep its size. */
  private capturing = false;

  constructor(
    private stage: HTMLElement,
    data: PreviewData,
    private events: PlayerEvents = {},
  ) {
    this.frameEl = document.createElement("div");
    Object.assign(this.frameEl.style, { position: "absolute", overflow: "hidden", background: "#000" });
    stage.appendChild(this.frameEl);
    // Bottom to top: picture, look, text, emojis. Throws NoWebGL when the browser can't draw the picture.
    this.glCanvas = document.createElement("canvas");
    layer(this.glCanvas);
    this.frameEl.appendChild(this.glCanvas);
    this.compositor = new Compositor(this.glCanvas);
    this.lookHost = document.createElement("div");
    layer(this.lookHost);
    this.lookHost.style.overflow = "hidden";
    this.frameEl.appendChild(this.lookHost);
    this.emojiCanvas = document.createElement("canvas");
    layer(this.emojiCanvas);
    this.emojiCanvas.style.zIndex = "3";
    this.frameEl.appendChild(this.emojiCanvas);
    this.emoji = new EmojiLayer(this.emojiCanvas, data.emojiBase);
    this.audio = new PreviewAudio();
    for (const el of this.shots.elements) this.audio.attach(el);
    for (const el of [...this.shots.elements, ...this.brolls.elements]) {
      for (const ev of ["seeked", "loadeddata", "canplay"]) el.addEventListener(ev, () => (this.dirty = true));
    }
    this.setData(data);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(stage);
    this.resize();
    document.addEventListener("visibilitychange", this.onVisibility);
    this.raf = requestAnimationFrame(this.loop);
    // Development: the engine from the console (window.__kivoPreview), for checking the picture against the render.
    if (process.env.NODE_ENV !== "production") (window as DevWindow).__kivoPreview = this;
  }

  setData(data: PreviewData): void {
    this.sources = new Map(data.sources.map((s) => [s.id, { url: s.url, hasAudio: s.hasAudio, width: s.width, height: s.height, fps: s.fps }]));
    this.brollUrl = data.broll;
    this.audio.setSoundUrls(new Map(data.sounds.map((s) => [s.id, s.url])));
    this.soundsIndex = soundIndex(data.sounds.map((s) => ({ ...s, file: s.url }) as SoundFile));
    this.musicBase = data.musicBase;
    if (this.edl) this.setEdl(this.edl);
  }

  private soundsIndex = soundIndex([]);
  private musicBase = "";
  private edl: EDL | null = null;

  /** Play this edit from now on (the time stays where it is, within the new length). */
  setEdl(edl: EDL): void {
    this.edl = edl;
    const scene = buildScene(edl, (id) => this.sources.get(id) ?? null);
    this.scene = scene;
    const lookOn = edl.design && isDesign(edl.design) ? edl.design : null;
    const words = edl.words ?? [];

    // Text: the look draws some graphics itself; the rest are the caption layer's (as in renderEdl).
    const assEdl = lookOn ? { ...edl, graphics: (edl.graphics ?? []).filter((g) => !DESIGN_INFO[lookOn].handles.includes(g.type)) } : edl;
    const script = buildAss(assEdl, words, { introBox: null });
    if (!this.captions) {
      this.capCanvas = document.createElement("canvas");
      layer(this.capCanvas);
      this.capCanvas.style.zIndex = "2";
      this.frameEl.insertBefore(this.capCanvas, this.emojiCanvas);
      this.captions = new CaptionLayer(this.capCanvas, script);
    } else this.captions.setScript(script);

    // Only looks that read right without a cut-out play live (the editor plays the last render for the rest).
    if (lookOn && DESIGN_INFO[lookOn].live) {
      if (!this.look) this.look = new LookLayer(this.lookHost, edl.width, edl.height);
      this.look.setEdit(edl, lookOn);
    } else if (this.look) {
      this.look.destroy();
      this.look = null;
    }
    this.emoji.preload(scene.emojis.map((e) => e.id));

    // Sound: the effects the render will mix (same plan, same seed), the music and the clip level.
    const lookEvents = lookOn ? (() => {
      const plan = designData(edl, lookOn, null);
      return designSfx(plan.beats, plan.scenes, lookOn);
    })() : undefined;
    const vibe = edl.vibe ?? (edl.talking ? "talking" : "hype");
    const sfx =
      edl.sfx !== false
        ? planSfx(designSound({ edl, lookEvents }), scene.T, this.soundsIndex, {
            seed: Math.round(scene.T * 1000) + edl.shots.length,
            speech: speechSpans(words),
            busDb: PALETTES[vibe].bus + (edl.music && !edl.talking ? 2 : 0),
          })
        : [];
    const mix: MixSetup = {
      talking: Boolean(edl.talking),
      originalAudioVolume: edl.originalAudioVolume,
      music: edl.music && this.musicBase ? { url: `${this.musicBase}${encodeURIComponent(edl.music.trackId)}`, start: edl.music.start, volume: edl.music.volume, duck: edl.music.duck } : null,
      speech: speechSpans(words),
      sfx,
      duration: scene.T,
    };
    this.audio.configure(mix);
    this.anchorT = Math.min(this.time, scene.T);
    this.anchorWall = performance.now();
    if (this.playing) this.audio.start(this.anchorT, this.audio.ctx.currentTime + 0.03);
    this.resize();
  }

  get time(): number {
    return this.playing ? this.anchorT + Math.max(0, performance.now() - this.anchorWall) / 1000 : this.anchorT;
  }

  get duration(): number {
    return this.scene?.T ?? 0;
  }

  get paused(): boolean {
    return !this.playing;
  }

  play(): void {
    if (this.playing || !this.scene) return;
    if (this.anchorT >= this.scene.T - 0.02) this.anchorT = 0;
    this.playing = true;
    // Sound is scheduled a moment ahead; the picture waits the same moment so the two start together.
    const lead = 0.03;
    this.anchorWall = performance.now() + lead * 1000;
    void this.audio.ctx.resume();
    this.audio.start(this.anchorT, this.audio.ctx.currentTime + lead);
    this.events.onPlay?.();
  }

  pause(): void {
    if (!this.playing) return;
    this.anchorT = Math.min(this.time, this.duration);
    this.playing = false;
    this.audio.stop();
    this.shots.pauseAll();
    this.brolls.pauseAll();
    this.dirty = true;
    this.events.onPause?.();
  }

  seek(t: number): void {
    this.anchorT = Math.max(0, Math.min(t, this.duration));
    this.anchorWall = performance.now();
    if (this.playing) this.audio.start(this.anchorT, this.audio.ctx.currentTime + 0.03);
    this.dirty = true;
    this.events.onTime?.(this.anchorT);
  }

  setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  /**
   * The frame at `t` as one picture, `width` pixels wide: footage, text and emojis (a look's words, drawn by their own
   * page, aren't included). Waits for the footage to be on that exact frame. For checking the preview against the
   * export, frame by frame.
   */
  async still(t: number, width?: number): Promise<HTMLCanvasElement> {
    const scene = this.scene;
    if (!scene) throw new Error("Nothing to show yet.");
    const w = Math.min(Math.round(width ?? scene.W), scene.W);
    const h = Math.round((w * scene.H) / scene.W);
    this.pause();
    this.seek(t);
    this.capturing = true;
    this.glCanvas.width = w;
    this.glCanvas.height = h;
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const g = out.getContext("2d");
    if (!g) throw new Error("No 2D canvas.");
    try {
      const until = performance.now() + 15_000;
      while (this.step(true) !== "exact") {
        if (performance.now() > until) throw new Error(`The footage at ${t.toFixed(3)}s didn't load.`);
        await new Promise((r) => setTimeout(r, 20));
      }
      // Same task as the draw: the picture is still in the drawing buffer.
      g.drawImage(this.glCanvas, 0, 0);
      const at = placeAt(scene, Math.min(this.anchorT, scene.T - 1e-3), true).t;
      const text = this.captions ? await this.captions.capture(at, w, h) : null;
      if (text) {
        const c = document.createElement("canvas");
        c.width = text.width;
        c.height = text.height;
        c.getContext("2d")?.putImageData(text, 0, 0);
        g.drawImage(c, 0, 0, w, h);
      }
      this.emoji.paint(g, emojisAt(scene, at), w / scene.W);
      return out;
    } finally {
      this.capturing = false;
      this.captions?.fitToBox();
      this.resize();
    }
  }

  private onVisibility = () => {
    // A hidden page gets no frames: playing on would leave the clips' sound running past their shots.
    if (document.hidden) this.pause();
  };

  private resize() {
    const sw = this.stage.clientWidth;
    const sh = this.stage.clientHeight;
    if (!sw || !sh) return;
    const W = this.scene?.W ?? 1080;
    const H = this.scene?.H ?? 1920;
    // The largest box of the edit's shape that fits, centred (object-fit: contain): nothing is ever stretched.
    const k = Math.min(sw / W, sh / H);
    const bw = Math.max(2, Math.round(W * k));
    const bh = Math.max(2, Math.round(H * k));
    Object.assign(this.frameEl.style, { left: `${Math.floor((sw - bw) / 2)}px`, top: `${Math.floor((sh - bh) / 2)}px`, width: `${bw}px`, height: `${bh}px` });
    if (!this.capturing) {
      // Sharp on the screen, never more pixels than the edit has.
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(2, Math.min(W, Math.round(bw * dpr)));
      const ch = Math.max(2, Math.round((cw * H) / W));
      for (const c of [this.glCanvas, this.emojiCanvas]) {
        if (c.width !== cw || c.height !== ch) {
          c.width = cw;
          c.height = ch;
        }
      }
    }
    this.look?.fit(bw);
    this.dirty = true;
  }

  private url(assetId: string): string {
    return this.sources.get(assetId)?.url ?? "";
  }

  private loop = () => {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.loop);
    this.step();
  };

  /**
   * One frame: bring the footage to the clock and draw every layer. "exact": the picture shows the footage at exactly
   * this moment; "near": drawn from a frame close by (playing, or a seek on its way); "wait": nothing new to draw.
   */
  private step(force = false): "exact" | "near" | "wait" {
    const scene = this.scene;
    if (!scene || !scene.shots.length) return "wait";
    let t = this.time;
    if (this.playing && t >= scene.T) {
      this.pause();
      this.anchorT = scene.T;
      t = scene.T;
    }
    // Paused, the picture is the export's own frame at this moment (its frame grid, its source frame); playing, the
    // footage runs on smoothly.
    const exactMode = !this.playing;
    const place = placeAt(scene, Math.min(t, scene.T - 1e-3), exactMode);
    const { i, local } = place;
    const at = place.t;

    // Footage: the shot on screen, and the next one or two waiting on their first frame. A new player loads only what
    // it shows until that is on screen: the others would share the connection with it.
    const slot = (k: number) => `${k}:${scene.shots[k]!.shot.assetId}:${scene.shots[k]!.shot.in}`;
    const f = footage(scene, i, local);
    const target = exactMode ? f.frame : f.time;
    // Settled on the right frame: within half a frame of its middle.
    const tol = (k: number) => frameLength(scene, k) * 0.45;
    const wants: Want[] = [{ slot: slot(i), src: this.url(scene.shots[i]!.shot.assetId), time: target, rate: f.rate, play: this.playing, tol: tol(i) }];
    for (let k = i + 1; this.drawn && k < scene.shots.length && k <= i + 2; k++) {
      if (k === i + 2 && scene.shots[i + 1]!.D > 1.5) break;
      wants.push({ slot: slot(k), src: this.url(scene.shots[k]!.shot.assetId), time: footage(scene, k, 0).frame, rate: 0, play: false, tol: tol(k) });
    }
    this.shots.sync(wants);
    const el = this.shots.element(slot(i));
    const cur = scene.shots[i]!.shot;
    const heard = this.playing && cur.keepAudio && (this.sources.get(cur.assetId)?.hasAudio ?? true);
    for (const v of this.shots.elements) this.audio.clip(v, heard && v === el);

    // B-roll: the cutaway on screen, and the next one loading.
    const b = brollAt(scene, at, (key) => this.brollLen.get(key) ?? null);
    const bw: Want[] = [];
    if (b && this.brollUrl[b.broll.key]) bw.push({ slot: `${b.broll.key}@${b.broll.start}`, src: this.brollUrl[b.broll.key]!, time: b.time, rate: 1, play: this.playing });
    const nb = nextBroll(scene, at);
    if (nb && this.drawn && nb !== b?.broll && this.brollUrl[nb.key]) bw.push({ slot: `${nb.key}@${nb.start}`, src: this.brollUrl[nb.key]!, time: 0, rate: 0, play: false });
    this.brolls.sync(bw);
    for (const w of bw) {
      const v = this.brolls.element(w.slot);
      if (v && Number.isFinite(v.duration)) this.brollLen.set(w.slot.split("@")[0]!, v.duration);
    }
    const bel = b ? this.brolls.element(`${b.broll.key}@${b.broll.start}`) : null;

    if (this.playing) this.audio.syncMusic(t);
    if (this.playing && performance.now() - this.lastEmit > 100) {
      this.lastEmit = performance.now();
      this.events.onTime?.(t);
    }

    // Paused and nothing moved: nothing to draw.
    const sig = `${at.toFixed(3)}|${el?.currentTime.toFixed(3)}|${el?.readyState}|${bel?.currentTime.toFixed(3) ?? ""}`;
    if (!force && !this.playing && !this.dirty && sig === this.lastSig) return "wait";
    this.lastSig = sig;
    this.dirty = false;

    const shotOk = hasFrame(el, target);
    const brollWanted = Boolean(b && this.brollUrl[b.broll.key]);
    const exact = onFrame(el, target, tol(i)) && (!brollWanted || onFrame(bel, b!.time, 1 / 60));
    const frame: Frame = {
      shot: shotOk ? { video: el, ...shotLook(scene, i, local, { width: el.videoWidth, height: el.videoHeight }) } : null,
      broll: b && hasFrame(bel, b.time) ? { video: bel, rect: b.broll.rect, zoom: b.zoom } : null,
      grade: scene.grade,
      letterbox: scene.letterbox,
      width: scene.W,
      height: scene.H,
      n: this.n++,
    };
    // Until the shot's footage is ready, the last picture stays (no black flash on a cut or a seek).
    if (frame.shot) {
      this.compositor.draw(frame);
      if (!this.drawn) {
        this.drawn = true;
        this.events.onFirstFrame?.();
        // The footage is in: now the song and the effects.
        this.audio.release();
      }
    }
    this.look?.frame(at);
    if (!this.capturing) {
      this.captions?.render(at, scene.W, scene.H, !this.playing);
      this.emoji.draw(emojisAt(scene, at), scene.W);
    }
    return frame.shot ? (exact ? "exact" : "near") : "wait";
  }

  destroy(): void {
    this.destroyed = true;
    if ((window as DevWindow).__kivoPreview === this) delete (window as DevWindow).__kivoPreview;
    document.removeEventListener("visibilitychange", this.onVisibility);
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.audio.destroy();
    this.shots.destroy();
    this.brolls.destroy();
    this.captions?.destroy();
    this.look?.destroy();
    this.compositor.destroy();
    this.stage.replaceChildren();
  }
}
