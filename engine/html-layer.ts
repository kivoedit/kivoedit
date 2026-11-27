import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { config } from "./config";

/**
 * Designed motion graphics, drawn by Chrome. A page (our own HTML + CSS templates, engine/design.ts) is stepped
 * through time frame by frame: it draws whatever moment it's told (`window.__frame(t)`, no clocks, so every render is
 * identical), each frame is captured on a transparent background, and the PNGs are packed straight into a MOV that
 * keeps the alpha channel for FFmpeg to overlay.
 *
 * Chrome comes from Puppeteer: its own headless shell in development, or the system Chromium on the server
 * (PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium in the Docker image).
 */

export interface HtmlLayerJob {
  /** The full page: it must define window.__init(data) and window.__frame(seconds). */
  html: string;
  data: unknown;
  width: number;
  height: number;
  fps: number;
  duration: number;
  /** Output .mov (PNG frames, alpha kept). */
  out: string;
  /** Working folder for the page file. */
  dir: string;
}

/** Bundled fonts as file:// URLs, for @font-face in the templates. */
export function fontUrl(file: string) {
  return pathToFileURL(path.join(config.fontsDir, file)).href;
}

/**
 * `__frame(t)` returns a short key for what it drew; a frame with the same key as the one before (a hold, or nothing on
 * screen) reuses that frame's image instead of capturing again, which makes empty stretches and holds nearly free.
 */
export async function renderHtmlLayer(job: HtmlLayerJob & { still?: boolean }): Promise<{ frames: number; captured: number; ms: number }> {
  const t0 = performance.now();
  const { default: puppeteer } = await import("puppeteer");
  const page_ = path.join(job.dir, `layer-${path.basename(job.out, ".mov")}.html`);
  await writeFile(page_, job.html, "utf8");
  const system = process.env.PUPPETEER_EXECUTABLE_PATH;
  const browser = await puppeteer.launch({
    headless: system ? true : "shell",
    ...(system ? { executablePath: system } : {}),
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files"],
  });
  const frames = job.still ? 1 : Math.max(1, Math.round(job.duration * job.fps));
  let captured = 0;
  // A still is one PNG; anything else is PNG frames packed into a MOV (alpha kept, no re-encode).
  const encoder = spawn(config.ffmpeg, ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(job.fps), "-c:v", "png", "-i", "-", ...(job.still ? ["-frames:v", "1", "-update", "1"] : []), "-c:v", "copy", job.out], { windowsHide: true });
  let encErr = "";
  encoder.stderr.on("data", (d) => (encErr += String(d)));
  const encoded = new Promise<void>((resolve, reject) => {
    encoder.on("error", reject);
    encoder.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`layer encoder exited ${code}: ${encErr.slice(-400)}`))));
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: job.width, height: job.height, deviceScaleFactor: 1 });
    await page.goto(pathToFileURL(page_).href, { waitUntil: "load" });
    await page.evaluate(async (data) => {
      await document.fonts.ready;
      (window as unknown as { __init: (d: unknown) => void }).__init(data);
    }, job.data as never);
    let lastKey: string | null = null;
    let lastPng: Uint8Array | null = null;
    for (let f = 0; f < frames; f++) {
      const key = await page.evaluate((t) => (window as unknown as { __frame: (t: number) => unknown }).__frame(t), f / job.fps);
      const k = typeof key === "string" ? key : null;
      let png: Uint8Array;
      if (k !== null && k === lastKey && lastPng) png = lastPng;
      else {
        png = await page.screenshot({ type: "png", omitBackground: true, optimizeForSpeed: true });
        captured++;
      }
      lastKey = k;
      lastPng = png;
      if (!encoder.stdin.write(png)) await new Promise((r) => encoder.stdin.once("drain", r));
    }
  } finally {
    encoder.stdin.end();
    await browser.close().catch(() => undefined);
  }
  await encoded;
  return { frames, captured, ms: Math.round(performance.now() - t0) };
}
