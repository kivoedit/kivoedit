import { spawn } from "node:child_process";
import { rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { jobSignal, throwIfJobAborted } from "./abort";
import { config } from "./config";
import { ffmpeg } from "./ffmpeg";

/**
 * Designed motion graphics, drawn by Chrome. A page (our own HTML + CSS templates, engine/design-page.ts) is stepped
 * through time frame by frame: it draws whatever moment it's told (`window.__frame(t)`, no clocks, so every render is
 * identical), each frame is captured on a transparent background, and the PNGs are packed straight into a MOV that
 * keeps the alpha channel for FFmpeg to overlay.
 *
 * Several browsers draw at once (headless Chrome composites all tabs of one browser on a single thread, so each
 * worker gets its own browser): long layers are split into stretches drawn side by side and joined afterwards.
 * LOOK_TABS sets how many (default: a third of the CPU threads, 1 to 4). Each layer captures only the rows it draws in.
 *
 * Chrome comes from Puppeteer: its own headless shell in development, or the system Chromium on the server
 * (PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium in the Docker image).
 */

export interface HtmlLayerJob {
  /** The full page: it must define window.__init(data), which may be called again with the next job's data, and window.__frame(seconds). */
  html: string;
  data: unknown;
  width: number;
  height: number;
  fps: number;
  duration: number;
  /** Output .mov (PNG frames, alpha kept), or .png for a still. */
  out: string;
  /** Working folder for the page file. */
  dir: string;
  still?: boolean;
  /** Capture only the rows the page says it draws in (window.__bounds); the layer is then placed at `y`. */
  band?: boolean;
}

export interface LayerStats {
  frames: number;
  captured: number;
  ms: number;
  /** Where the captured rows start (0 = the full frame was captured). */
  y: number;
}

/** Bundled fonts as file:// URLs, for @font-face in the templates. */
export function fontUrl(file: string) {
  return pathToFileURL(path.join(config.fontsDir, file)).href;
}

export function lookTabs(): number {
  const env = Number(process.env.LOOK_TABS);
  if (env >= 1) return Math.min(12, Math.floor(env));
  return Math.max(1, Math.min(4, Math.floor(config.cpus / 3)));
}

/** Frames per stretch when a layer is split across tabs (shorter stretches lose a little to page setup). */
const STRETCH = 90;

type Browser = Awaited<ReturnType<(typeof import("puppeteer"))["default"]["launch"]>>;
type Page = Awaited<ReturnType<Browser["newPage"]>>;

async function launch(): Promise<Browser> {
  const { default: puppeteer } = await import("puppeteer");
  const system = process.env.PUPPETEER_EXECUTABLE_PATH;
  return puppeteer.launch({
    headless: system ? true : "shell",
    ...(system ? { executablePath: system } : {}),
    // Never --force-color-profile: it makes every capture about 3x slower.
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files"],
  });
}

/**
 * Draw frames [from, to) of one job into `out`. `pages` keeps each template loaded (fonts and all) for the next job
 * that uses it: the page is simply given the new job's data, which is much cheaper than loading it again.
 */
async function drawStretch(browser: Browser, pageUrl: string, job: HtmlLayerJob, from: number, to: number, out: string, pages: Map<string, Page>): Promise<{ captured: number; y: number }> {
  const encoder = spawn(config.ffmpeg, ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(job.fps), "-c:v", "png", "-i", "-", ...(job.still ? ["-frames:v", "1", "-update", "1"] : []), "-c:v", "copy", out], { windowsHide: true });
  let encErr = "";
  let encoderGone = false;
  encoder.stderr.on("data", (d) => (encErr += String(d)));
  // An encoder that died makes the next write fail (EPIPE). Unhandled, that error would crash the worker; `encoded`
  // below reports why the encoder stopped instead.
  encoder.stdin.on("error", () => undefined);
  const encoded = new Promise<void>((resolve, reject) => {
    encoder.on("error", reject);
    encoder.on("close", (code) => {
      encoderGone = true;
      if (code === 0) resolve();
      else reject(new Error(`layer encoder exited ${code}: ${encErr.slice(-400)}`));
    });
  });
  encoded.catch(() => undefined);
  // The job's deadline stops the encoder too.
  const signal = jobSignal();
  const kill = () => encoder.kill("SIGKILL");
  signal?.addEventListener("abort", kill, { once: true });
  let captured = 0;
  let y = 0;
  try {
    let page = pages.get(pageUrl);
    if (!page) {
      page = await browser.newPage();
      await page.setViewport({ width: job.width, height: job.height, deviceScaleFactor: 1 });
      await page.goto(pageUrl, { waitUntil: "load" });
      pages.set(pageUrl, page);
    } else {
      const vp = page.viewport();
      if (vp?.width !== job.width || vp?.height !== job.height) await page.setViewport({ width: job.width, height: job.height, deviceScaleFactor: 1 });
    }
    await page.evaluate(async (data) => {
      // Load every font before measuring: text is sized to fit, so it must be measured in the real font.
      await Promise.all(Array.from(document.fonts).map((f) => f.load().catch(() => null)));
      await document.fonts.ready;
      (window as unknown as { __init: (d: unknown) => void }).__init(data);
    }, job.data as never);
    // Capturing fewer rows is what makes a frame cheaper (the cost follows the pixel count).
    const band = job.band ? await page.evaluate(() => (window as unknown as { __bounds?: () => { y: number; h: number } | null }).__bounds?.() ?? null) : null;
    const clip = band ? { x: 0, y: band.y, width: job.width, height: band.h } : undefined;
    y = band?.y ?? 0;
    let lastKey: string | null = null;
    let lastPng: Uint8Array | null = null;
    for (let f = from; f < to; f++) {
      throwIfJobAborted();
      if (encoderGone) await encoded.then(() => Promise.reject(new Error("layer encoder stopped before the last frame")));
      const key = await page.evaluate((t) => (window as unknown as { __frame: (t: number) => unknown }).__frame(t), f / job.fps);
      const k = typeof key === "string" ? key : null;
      let png: Uint8Array;
      if (k !== null && k === lastKey && lastPng) png = lastPng;
      else {
        png = await page.screenshot({ type: "png", omitBackground: true, optimizeForSpeed: true, captureBeyondViewport: false, ...(clip ? { clip } : {}) });
        captured++;
      }
      lastKey = k;
      lastPng = png;
      // Wait for the encoder to catch up, or for it to stop (a dead encoder never drains).
      if (!encoder.stdin.write(png)) await Promise.race([new Promise((r) => encoder.stdin.once("drain", r)), encoded]);
    }
  } finally {
    signal?.removeEventListener("abort", kill);
    encoder.stdin.end();
  }
  await encoded;
  return { captured, y };
}

/**
 * Draw several layers with one browser, `tabs` stretches at a time. `__frame(t)` returns a short key for what it drew;
 * a frame with the same key as the one before (a hold, or nothing on screen) reuses that frame's image instead of
 * capturing again, which makes empty stretches and holds nearly free.
 */
export async function renderHtmlLayers(jobs: HtmlLayerJob[], tabs = lookTabs()): Promise<LayerStats[]> {
  if (!jobs.length) return [];
  const t0 = performance.now();
  const pages = new Map<string, string>();
  for (const job of jobs) {
    if (pages.has(job.html)) continue;
    const file = path.join(job.dir, `look-page-${pages.size}.html`);
    await writeFile(file, job.html, "utf8");
    pages.set(job.html, pathToFileURL(file).href);
  }
  // Every job becomes one or more stretches of frames.
  const tasks: Array<{ job: number; from: number; to: number; out: string }> = [];
  const parts: string[][] = jobs.map(() => []);
  jobs.forEach((job, j) => {
    const frames = job.still ? 1 : Math.max(1, Math.round(job.duration * job.fps));
    const n = job.still ? 1 : Math.max(1, Math.min(tabs, Math.round(frames / STRETCH)));
    for (let i = 0; i < n; i++) {
      const from = Math.floor((i * frames) / n);
      const to = Math.floor(((i + 1) * frames) / n);
      const out = n === 1 ? job.out : job.out.replace(/\.mov$/, `.part${i}.mov`);
      parts[j]!.push(out);
      tasks.push({ job: j, from, to, out });
    }
  });
  // Long stretches first, so the tabs finish together.
  const order = [...tasks].sort((a, b) => b.to - b.from - (a.to - a.from));
  const captured = jobs.map(() => 0);
  const offsets = jobs.map(() => 0);
  // One browser per worker: headless Chrome composites every tab of a browser on one thread, so tabs of the same
  // browser don't capture any faster side by side, but separate browsers do.
  let next = 0;
  const worker = async () => {
    const browser = await launch();
    const loaded = new Map<string, Page>();
    try {
      while (next < order.length) {
        const task = order[next++]!;
        const job = jobs[task.job]!;
        const r = await drawStretch(browser, pages.get(job.html)!, job, task.from, task.to, task.out, loaded);
        captured[task.job]! += r.captured;
        offsets[task.job] = r.y;
      }
    } finally {
      await browser.close().catch(() => undefined);
    }
  };
  await Promise.all(Array.from({ length: Math.min(tabs, order.length) }, worker));
  // Join the stretches of split layers (same codec, so no re-encode).
  await Promise.all(
    jobs.map(async (job, j) => {
      const ps = parts[j]!;
      if (ps.length < 2) return;
      const list = job.out.replace(/\.mov$/, ".parts.txt");
      await writeFile(list, ps.map((p) => `file '${path.basename(p)}'`).join("\n"), "utf8");
      await ffmpeg(["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.basename(list), "-c", "copy", path.basename(job.out)], { cwd: path.dirname(job.out) });
      await Promise.all([...ps, list].map((p) => rm(p, { force: true })));
    }),
  );
  const ms = Math.round(performance.now() - t0);
  return jobs.map((job, j) => ({ frames: job.still ? 1 : Math.max(1, Math.round(job.duration * job.fps)), captured: captured[j]!, ms, y: offsets[j]! }));
}

/** One layer on its own (kept for callers that draw a single layer). */
export async function renderHtmlLayer(job: HtmlLayerJob): Promise<LayerStats> {
  const [stats] = await renderHtmlLayers([job], 1);
  return stats!;
}
