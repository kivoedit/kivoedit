/**
 * The preview's footage: a few hidden <video> elements shared by the shots, so the one on screen plays while the
 * next ones wait seeked to their first frame (a cut then shows its new shot at once, with no load). Each element is
 * kept in step with the preview's clock: a small drift is eased out with the playback rate, a big one is a seek.
 * B-roll footage gets elements of its own.
 */

export interface Want {
  /** What the element is for (a shot's key): the same slot keeps the same element. */
  slot: string;
  src: string;
  /** Where in the footage it should be now (seconds). */
  time: number;
  /** How fast its footage runs now (0 while the picture holds). */
  rate: number;
  /** On screen and the preview playing. */
  play: boolean;
  /** Paused: how close counts as there (default a sixtieth of a second; half a frame to show one exact frame). */
  tol?: number;
}

interface Slot {
  el: HTMLVideoElement;
  slot: string | null;
  src: string | null;
  /** The seek we last asked for (seeks queue up in the browser: don't ask again while one is on its way). */
  target: number;
  lastUse: number;
}

const DRIFT_SEEK = 0.25;
const SCRUB_EPS = 1 / 60;

function makeVideo(muted: boolean): HTMLVideoElement {
  const el = document.createElement("video");
  el.preload = "auto";
  el.playsInline = true;
  el.muted = muted;
  el.crossOrigin = "anonymous";
  el.disablePictureInPicture = true;
  el.setAttribute("aria-hidden", "true");
  return el;
}

export class VideoPool {
  readonly slots: Slot[];
  private tick = 0;

  constructor(size: number, muted = false) {
    this.slots = Array.from({ length: size }, () => ({ el: makeVideo(muted), slot: null, src: null, target: -1, lastUse: 0 }));
  }

  get elements(): HTMLVideoElement[] {
    return this.slots.map((s) => s.el);
  }

  /** The element serving a slot, if any. */
  element(slot: string): HTMLVideoElement | null {
    return this.slots.find((s) => s.slot === slot)?.el ?? null;
  }

  /**
   * Give each wanted slot an element (in order of importance: the one on screen first) and bring it to its time.
   * Elements nobody wants stop playing.
   */
  sync(wants: Want[]): void {
    this.tick++;
    const kept = new Set<Slot>();
    for (const w of wants) {
      let s = this.slots.find((x) => x.slot === w.slot);
      // A free element already holding this footage seeks without reloading it; otherwise the least recently used.
      if (!s) {
        const free = this.slots.filter((x) => !kept.has(x) && !wants.some((o) => o !== w && o.slot === x.slot));
        s = free.find((x) => x.src === w.src) ?? free.sort((a, b) => a.lastUse - b.lastUse)[0];
        if (!s) continue;
        s.slot = w.slot;
        s.target = -1;
      }
      kept.add(s);
      s.lastUse = this.tick;
      this.bring(s, w);
    }
    for (const s of this.slots) {
      if (kept.has(s)) continue;
      if (!s.el.paused) s.el.pause();
    }
  }

  private bring(s: Slot, w: Want) {
    const el = s.el;
    if (s.src !== w.src) {
      s.src = w.src;
      s.target = -1;
      el.src = w.src;
      el.load();
    }
    if (el.readyState < 1) return; // no metadata yet: seeking would be lost
    const end = Number.isFinite(el.duration) ? Math.max(0, el.duration - 0.05) : w.time;
    const time = Math.min(w.time, end);
    if (w.play && w.rate > 0) {
      const drift = el.currentTime - time;
      if (Math.abs(drift) > DRIFT_SEEK && !el.seeking) {
        el.currentTime = time;
        s.target = time;
      }
      // Ease a small drift out over about a second instead of seeking (a seek stalls the picture).
      const rate = Math.min(4, Math.max(0.0625, w.rate * (1 - Math.max(-0.1, Math.min(0.1, drift)))));
      if (Math.abs(el.playbackRate - rate) > 0.005) el.playbackRate = rate;
      if (el.paused) void el.play().catch(() => undefined);
    } else {
      if (!el.paused) el.pause();
      const tol = w.tol ?? SCRUB_EPS;
      if (Math.abs(el.currentTime - time) > tol && (!el.seeking || Math.abs(s.target - time) > tol)) {
        el.currentTime = time;
        s.target = time;
      }
    }
  }

  /** Paused, everything waits where it is. */
  pauseAll(): void {
    for (const s of this.slots) if (!s.el.paused) s.el.pause();
  }

  destroy(): void {
    for (const s of this.slots) {
      s.el.pause();
      s.el.removeAttribute("src");
      s.el.load();
    }
  }
}

/** Whether an element has a picture for this moment (decoded, and not far from where it should be). */
export function hasFrame(el: HTMLVideoElement | null, time: number): el is HTMLVideoElement {
  return Boolean(el && el.readyState >= 2 && el.videoWidth > 0 && Math.abs(el.currentTime - time) < 0.6);
}

/** The element shows the frame at `time` itself: settled within `tol` seconds of it. */
export function onFrame(el: HTMLVideoElement | null, time: number, tol: number): boolean {
  return Boolean(el && !el.seeking && el.readyState >= 2 && el.videoWidth > 0 && Math.abs(el.currentTime - time) <= tol);
}
