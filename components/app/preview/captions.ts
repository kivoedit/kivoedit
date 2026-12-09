import JASSUB from "jassub";
import { BUNDLED_FONTS } from "@/engine/fonts";

/**
 * Captions, titles and every other text graphic in the preview: the edit's ASS script (engine/captions.ts builds it,
 * the same call the render makes) drawn by libass compiled to WebAssembly (jassub), with KivoEdit's own fonts. The
 * render draws the same script with libass inside FFmpeg, so text lands where the export puts it.
 */

/** Our fonts by the names the script asks for (case doesn't matter to jassub). */
export const fontUrl = (file: string) => `/api/media/lib/font/${encodeURIComponent(file)}`;
const FONTS: Record<string, string> = Object.fromEntries(Object.entries(BUNDLED_FONTS).map(([name, file]) => [name.toLowerCase(), fontUrl(file)]));

export class CaptionLayer {
  private inst: JASSUB | null = null;
  private ready: Promise<void>;
  private track = "";
  private pending: string | null = null;
  /** Settles once the latest script is loaded (setTrack runs in jassub's worker). */
  private loaded: Promise<void> = Promise.resolve();
  private failed = false;
  /** Font files already handed to jassub. */
  private fonts = new Set<string>();

  constructor(canvas: HTMLCanvasElement, script: string) {
    this.track = script;
    try {
      this.inst = new JASSUB({ canvas, subContent: script, availableFonts: FONTS, defaultFont: "inter", queryFonts: false });
      this.ready = this.inst.ready.catch((e: unknown) => {
        this.failed = true;
        console.warn("[preview] captions unavailable:", e);
      });
      this.loaded = this.ready.then(() => this.preload(script)).catch(() => undefined);
    } catch (e) {
      this.failed = true;
      this.ready = Promise.resolve();
      console.warn("[preview] captions unavailable:", e);
    }
  }

  get ok(): boolean {
    return !this.failed;
  }

  /** A new script (captions or text changed): libass reads it in a few milliseconds. */
  setScript(script: string): void {
    if (script === this.track) return;
    this.track = script;
    this.pending = script;
    // Chained, so `loaded` covers every script set before it (only the newest is actually loaded).
    this.loaded = this.loaded
      .then(() => this.ready)
      .then(async () => {
        if (this.pending === null || !this.inst || this.failed) return;
        const s = this.pending;
        this.pending = null;
        await this.preload(s);
        await this.inst.renderer.setTrack(s);
      })
      .catch(() => undefined);
  }

  /**
   * The fonts a script's lines use, loaded before it's drawn. Left to itself jassub fetches a font the first time
   * libass asks for it and draws that frame without it, so a hook or label would be missing the first time it shows.
   */
  private async preload(script: string): Promise<void> {
    const inst = this.inst;
    if (!inst || this.failed) return;
    const styleFont = new Map<string, string>();
    const used = new Set<string>();
    for (const line of script.split("\n")) {
      if (line.startsWith("Style:")) {
        const [name, font] = line.slice(6).split(",");
        if (name && font) styleFont.set(name.trim(), font.trim().toLowerCase());
      } else if (line.startsWith("Dialogue:")) {
        const style = line.slice(9).split(",")[3]?.trim();
        if (style) used.add(style);
      }
    }
    const names = new Set([...used].map((s) => styleFont.get(s)).filter((f): f is string => Boolean(f)));
    for (const m of script.matchAll(/\\fn([^\\}]+)/g)) names.add((m[1] ?? "").trim().toLowerCase());
    const urls = [...names].map((n) => FONTS[n]).filter((u): u is string => typeof u === "string" && !this.fonts.has(u));
    if (!urls.length) return;
    urls.forEach((u) => this.fonts.add(u));
    await inst.renderer.addFonts(urls);
  }

  /** Draw moment `t` (`w` x `h`: the edit's size, which the script is laid out for). */
  render(t: number, w: number, h: number, repaint = false): void {
    if (!this.inst || this.failed) return;
    const inst = this.inst;
    void this.loaded.then(() => {
      if (!this.failed) void inst.manualRender({ expectedDisplayTime: performance.now(), width: w, height: h, mediaTime: t }, repaint).catch(() => undefined);
    });
  }

  /**
   * Moment `t` drawn at `w` x `h` pixels, as pixels (a still of the preview); null when the text layer isn't available.
   * Read back from jassub's worker (its single-frame readback), not from the page's canvas: that canvas only takes the
   * worker's frames when the page paints, so a hidden page, or a read right after a draw, would get an older frame.
   * fitToBox() goes back to the on-screen size afterwards.
   */
  async capture(t: number, w: number, h: number): Promise<ImageData | null> {
    await this.ready;
    await this.loaded;
    const inst = this.inst;
    if (!inst || this.failed) return null;
    const busy = () => (inst as unknown as { busy?: boolean }).busy === true;
    const idle = async () => {
      for (let i = 0; i < 300 && busy(); i++) await new Promise((r) => setTimeout(r, 10));
    };
    await idle();
    await inst.resize(false, w, h);
    await idle();
    const renderer = inst.renderer as unknown as { _drawCapture(time: number): Promise<{ data: Uint8ClampedArray; width: number; height: number } | undefined> };
    const shot = await renderer._drawCapture(t + inst.timeOffset);
    if (!shot || !shot.width || !shot.height) return null;
    return new ImageData(new Uint8ClampedArray(shot.data), shot.width, shot.height);
  }

  /** Back to rendering at the canvas's on-screen size. */
  fitToBox(): void {
    const inst = this.inst;
    if (!inst || this.failed) return;
    void this.ready.then(() => inst.resize(true)).catch(() => undefined);
  }

  destroy(): void {
    const inst = this.inst;
    this.inst = null;
    void this.ready.then(() => inst?.destroy()).catch(() => undefined);
  }
}
