/** The preview's layer above the captions (captions.ts): the emojis that pop, in the render's order. */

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
