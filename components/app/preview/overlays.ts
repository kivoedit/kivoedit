import { designData, type Design } from "@/engine/design";
import { designPage } from "@/engine/design-page";
import type { EDL } from "@/engine/types";
import { fontUrl } from "./captions";

/**
 * The preview's layers above the picture, in the render's order: a designed look's giant words (engine/design-page.ts,
 * the very page the render captures), then captions (captions.ts), then the emojis that pop above them.
 */

type EmojiItem = { id: string; x: number; y: number; size: number };

/** Emojis, drawn on a 2D canvas over the captions with the render's pop (size and place from scene.emojisAt). */
export class EmojiLayer {
  private ctx: CanvasRenderingContext2D | null;
  private images = new Map<string, HTMLImageElement>();
  private drewSomething = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private base: string,
  ) {
    this.ctx = canvas.getContext("2d");
  }

  private image(id: string): HTMLImageElement | null {
    if (!this.base) return null;
    let img = this.images.get(id);
    if (!img) {
      img = new Image();
      img.decoding = "async";
      img.src = `${this.base}${encodeURIComponent(id)}.png`;
      this.images.set(id, img);
    }
    return img.complete && img.naturalWidth ? img : null;
  }

  /** Load the images an edit uses before their moment comes. */
  preload(ids: string[]): void {
    for (const id of ids) this.image(id);
  }

  /** Draw these emojis (centre and size in the edit's pixels; the edit is W wide). */
  draw(items: EmojiItem[], W: number): void {
    const { ctx, canvas } = this;
    if (!ctx) return;
    if (!items.length && !this.drewSomething) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    this.drewSomething = this.paint(ctx, items, canvas.width / W) > 0;
  }

  /** Draw these emojis onto any canvas, `k` canvas pixels per edit pixel; how many were drawn. */
  paint(ctx: CanvasRenderingContext2D, items: EmojiItem[], k: number): number {
    let n = 0;
    for (const e of items) {
      const img = this.image(e.id);
      if (!img) continue;
      const s = e.size * k;
      ctx.drawImage(img, e.x * k - s / 2, e.y * k - s / 2, s, s);
      n++;
    }
    return n;
  }
}

/**
 * A designed look's words, drawn by its own page in an iframe that follows the preview's clock (the page draws any
 * moment it's asked for: window.__frame(t)). The render then puts the person back in front of the words with a
 * cut-out the browser doesn't have, so here the words sit over everything.
 */
export class LookLayer {
  private frameEl: HTMLIFrameElement;
  private ready = false;
  private data: unknown = null;
  private lastT = -1;

  constructor(
    private host: HTMLElement,
    private W: number,
    private H: number,
  ) {
    const f = document.createElement("iframe");
    f.title = "Look";
    f.setAttribute("aria-hidden", "true");
    f.tabIndex = -1;
    Object.assign(f.style, { position: "absolute", left: "0", top: "0", width: `${W}px`, height: `${H}px`, border: "0", pointerEvents: "none", transformOrigin: "0 0", background: "transparent", colorScheme: "normal" });
    f.srcdoc = designPage(fontUrl);
    f.addEventListener("load", () => {
      this.ready = true;
      this.init();
    });
    host.appendChild(f);
    this.frameEl = f;
  }

  private get win(): (Window & { __init?: (d: unknown) => void; __frame?: (t: number) => unknown }) | null {
    return (this.frameEl.contentWindow as Window & { __init?: (d: unknown) => void; __frame?: (t: number) => unknown }) ?? null;
  }

  private init() {
    if (!this.ready || !this.data) return;
    try {
      this.win?.__init?.(this.data);
      this.lastT = -1;
    } catch {
      /* the page isn't there yet */
    }
  }

  /** The edit's words for this look (same data the render draws from, with the head where it's usually found). */
  setEdit(edl: EDL, look: Design): void {
    this.data = designData(edl, look, null);
    this.init();
  }

  /** Fit the page (drawn at the edit's size) to the player's box. */
  fit(boxW: number): void {
    this.frameEl.style.transform = `scale(${boxW / this.W})`;
  }

  frame(t: number): void {
    if (!this.ready || !this.data || Math.abs(t - this.lastT) < 1 / 120) return;
    this.lastT = t;
    try {
      this.win?.__frame?.(t);
    } catch {
      /* drawing a moment never stops the preview */
    }
  }

  destroy(): void {
    this.frameEl.remove();
  }
}
