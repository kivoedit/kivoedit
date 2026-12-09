import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { cp, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { changingFrames } from "../remotion/graphics/spec";
import type { BatchJob, BatchProps, LayerContent, MeasureJob, MeasureProps, MeasureResult } from "../remotion/types";
import { jobSignal, throwIfJobAborted } from "./abort";
import { config } from "./config";
import { limiter } from "./num";

/**
 * Designed looks and motion graphics, drawn by Remotion (remotion/: our React compositions) in headless Chrome, each
 * frame captured on a transparent background and the PNGs packed straight into a MOV that keeps the alpha channel for
 * FFmpeg to overlay.
 *
 * What keeps it fast on a small server:
 * - one bundle (built in the Docker image, or once per change of the sources in development) and one Chrome, kept
 *   open between renders;
 * - only the rows a drawing uses are captured (looks measure theirs in the page, graphics know theirs from their spec),
 *   in batches as tall as their tallest drawing, grouped so a few page loads cover every drawing;
 * - a frame that looks like the one before (a hold, or nothing on screen) is never captured again: its picture is
 *   written again instead.
 *
 * Chrome is the system Chromium on the server (CHROME_EXECUTABLE=/usr/bin/chromium in the Docker image), or a
 * Chrome Headless Shell already on this machine in development. Nothing is ever downloaded.
 */

export interface LayerJob {
  content: LayerContent;
  width: number;
  height: number;
  fps: number;
  duration: number;
  /** Output .mov (PNG frames, alpha kept), or .png for a still. */
  out: string;
  still?: boolean;
  /** Capture only the rows the drawing uses; the layer is then placed at `y`. */
  band?: boolean;
}

export interface LayerStats {
  frames: number;
  /** Frames Chrome actually captured (the rest repeat the frame before). */
  captured: number;
  ms: number;
  /** Where the captured rows start (0 = the full frame). */
  y: number;
}

const ROOT = path.resolve(/*turbopackIgnore: true*/ ".");

/* ---------------- Chrome ---------------- */

export function chromeExecutable(): { path: string; mode: "headless-shell" | "chrome-for-testing" } {
  const env = process.env.CHROME_EXECUTABLE || process.env.PUPPETEER_EXECUTABLE_PATH;
  if (env) return { path: env, mode: /headless[-_]shell/i.test(path.basename(env)) ? "headless-shell" : "chrome-for-testing" };
  const exe = process.platform === "win32" ? "chrome-headless-shell.exe" : "chrome-headless-shell";
  const roots = [path.join(os.homedir(), ".cache", "puppeteer", "chrome-headless-shell"), path.join(ROOT, "node_modules", ".remotion", "chrome-headless-shell")];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    for (const version of readdirSync(root).sort().reverse()) {
      const dir = path.join(root, version);
      const direct = path.join(dir, exe);
      if (existsSync(direct)) return { path: direct, mode: "headless-shell" };
      for (const sub of existsSync(dir) ? readdirSync(dir) : []) {
        const p = path.join(dir, sub, exe);
        if (existsSync(p)) return { path: p, mode: "headless-shell" };
      }
    }
  }
  throw new Error("no Chrome to draw graphics with: set CHROME_EXECUTABLE (the Docker image uses /usr/bin/chromium)");
}

/**
 * Chrome as our previous renderer launched it: no forced colour profile (it made every capture about 3x slower) and
 * the platform's own font hinting (so text is fitted exactly as the looks were tuned). Chrome's frame-rate limit and
 * vsync are off: Remotion waits for each frame on requestAnimationFrame, which they held to about 60 a second (measured
 * on 10 graphics at 1080x1920: 90 ms a frame with them, 54 ms without). The GL renderer made no difference.
 */
const CHROMIUM = {
  flags: { "force-color-profile": false, "font-render-hinting": false, "disable-frame-rate-limit": true, "disable-gpu-vsync": true },
};

type Renderer = typeof import("@remotion/renderer");
type Browser = Awaited<ReturnType<Renderer["openBrowser"]>>;

let browser: Promise<Browser> | null = null;
let users = 0;
let idle: NodeJS.Timeout | null = null;

async function launch(): Promise<Browser> {
  const { openBrowser } = await import("@remotion/renderer");
  const chrome = chromeExecutable();
  return openBrowser("chrome", { browserExecutable: chrome.path, chromeMode: chrome.mode, chromiumOptions: CHROMIUM, logLevel: "error" });
}

async function withBrowser<T>(fn: (b: Browser) => Promise<T>): Promise<T> {
  users++;
  if (idle) {
    clearTimeout(idle);
    idle = null;
  }
  try {
    browser ??= launch().catch((e: unknown) => {
      browser = null;
      throw e;
    });
    return await fn(await browser);
  } catch (e) {
    // A broken Chrome is replaced on the next render.
    await closeLayerBrowser();
    throw e;
  } finally {
    users--;
    if (users === 0 && browser) {
      idle = setTimeout(() => void closeLayerBrowser(), 20_000);
      idle.unref();
    }
  }
}

/** Close the shared Chrome (scripts call this before exiting; the worker lets it close itself when idle). */
export async function closeLayerBrowser(): Promise<void> {
  const b = browser;
  browser = null;
  if (idle) {
    clearTimeout(idle);
    idle = null;
  }
  if (b) await b.then((x) => x.close({ silent: true })).catch(() => undefined);
}

/* ---------------- the bundle ---------------- */

let bundled: Promise<string> | null = null;

/** Every source the compositions can import (remotion/ and the pure engine modules), and the fonts they load. */
async function sourcesHash(): Promise<string> {
  const h = createHash("sha256");
  const walk = async (dir: string): Promise<void> => {
    if (!existsSync(dir)) return;
    const entries = (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) await walk(p);
      else if (/\.(tsx?|css)$/.test(e.name)) {
        h.update(path.relative(ROOT, p));
        h.update(await readFile(p));
      }
    }
  };
  await walk(path.join(ROOT, "remotion"));
  await walk(path.join(ROOT, "engine"));
  for (const pkg of ["remotion", "@remotion/bundler", "@remotion/layout-utils"]) {
    const file = path.join(ROOT, "node_modules", pkg, "package.json");
    if (existsSync(file)) h.update(`${pkg}@${(JSON.parse(await readFile(file, "utf8")) as { version: string }).version}`);
  }
  for (const f of readdirSync(config.fontsDir).sort()) h.update(f);
  return h.digest("hex").slice(0, 16);
}

/** Build the bundle into `outDir` (the Docker image builds it once: scripts/remotion-bundle.ts). */
export async function buildRemotionBundle(outDir: string): Promise<string> {
  const { bundle } = await import("@remotion/bundler");
  const pub = `${outDir}.public`;
  await rm(pub, { recursive: true, force: true });
  await mkdir(path.join(pub, "fonts"), { recursive: true });
  // Only the fonts go in its public folder (public/ also holds the site's showcase videos).
  await cp(config.fontsDir, path.join(pub, "fonts"), { recursive: true });
  const tmp = `${outDir}.tmp-${process.pid}`;
  await rm(tmp, { recursive: true, force: true });
  await bundle({ entryPoint: path.join(ROOT, "remotion", "index.ts"), outDir: tmp, publicDir: pub, enableCaching: true, onProgress: () => undefined });
  await rm(outDir, { recursive: true, force: true });
  await rename(tmp, outDir);
  await rm(pub, { recursive: true, force: true });
  return outDir;
}

/** The bundle to render from: REMOTION_BUNDLE (built with the image), else built here once per change of the sources. */
export function remotionBundle(): Promise<string> {
  if (process.env.REMOTION_BUNDLE) return Promise.resolve(path.resolve(/*turbopackIgnore: true*/ process.env.REMOTION_BUNDLE));
  bundled ??= (async () => {
    const dir = path.join(config.workDir, "remotion");
    const name = `bundle-${await sourcesHash()}`;
    const out = path.join(dir, name);
    if (existsSync(path.join(out, "index.html"))) return out;
    await mkdir(dir, { recursive: true });
    const t0 = performance.now();
    await buildRemotionBundle(out);
    console.log(`[remotion] bundled the compositions in ${((performance.now() - t0) / 1000).toFixed(1)}s`);
    // Older bundles are of no further use.
    for (const e of readdirSync(dir)) if (e.startsWith("bundle-") && e !== name) await rm(path.join(dir, e), { recursive: true, force: true }).catch(() => undefined);
    return out;
  })().catch((e: unknown) => {
    bundled = null;
    throw e;
  });
  return bundled;
}

/* ---------------- planning ---------------- */

/** How long a page load and a captured frame take (ms), roughly, on the 2-vCPU server: used only to group drawings. */
const PAGE_MS = 700;
const frameMs = (w: number, h: number) => 4 + (26 * w * h) / (1080 * 1920);

interface Planned {
  job: number;
  /** The rows the drawing uses. */
  y: number;
  h: number;
  /** Its frames that differ from the frame before. */
  changing: number[];
  frames: number;
}

/**
 * Split drawings (of one width) into batches, each as tall as its tallest drawing, at the lowest estimated cost: one
 * page load per batch against the extra rows short drawings capture in a tall batch.
 */
export function groupByHeight(items: Array<{ h: number; n: number }>, width: number): number[][] {
  const order = items.map((it, i) => ({ ...it, i })).sort((a, b) => a.h - b.h);
  const n = order.length;
  const best = new Array<number>(n + 1).fill(Infinity);
  const from = new Array<number>(n + 1).fill(0);
  best[0] = 0;
  for (let i = 1; i <= n; i++) {
    let frames = 0;
    const tallest = order[i - 1]!.h;
    for (let j = i - 1; j >= 0; j--) {
      frames += order[j]!.n;
      const cost = best[j]! + PAGE_MS + frames * frameMs(width, tallest);
      if (cost < best[i]!) {
        best[i] = cost;
        from[i] = j;
      }
    }
  }
  const groups: number[][] = [];
  for (let i = n; i > 0; i = from[i]!) groups.unshift(order.slice(from[i]!, i).map((o) => o.i));
  return groups;
}

/* ---------------- writing frames ---------------- */

/** One drawing's output: frames arrive in order, each written as many times as it lasts. */
class Output {
  private enc: ChildProcessWithoutNullStreams | null = null;
  private done: Promise<void> | null = null;
  private err = "";
  private gone = false;

  constructor(private job: LayerJob) {}

  private start() {
    const { job } = this;
    const enc = spawn(config.ffmpeg, ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(job.fps), "-c:v", "png", "-i", "-", "-c:v", "copy", job.out], { windowsHide: true });
    enc.stderr.on("data", (d) => (this.err += String(d)));
    // A dead encoder makes the next write fail (EPIPE); `done` reports why it stopped instead of crashing the worker.
    enc.stdin.on("error", () => undefined);
    this.done = new Promise<void>((resolve, reject) => {
      enc.on("error", reject);
      enc.on("close", (code) => {
        this.gone = true;
        if (code === 0) resolve();
        else reject(new Error(`layer encoder exited ${code}: ${this.err.slice(-400)}`));
      });
    });
    this.done.catch(() => undefined);
    this.enc = enc;
  }

  async write(png: Buffer, times: number): Promise<void> {
    if (this.job.still) {
      await writeFile(this.job.out, png);
      return;
    }
    if (!this.enc) this.start();
    for (let i = 0; i < times; i++) {
      if (this.gone) await this.done!.then(() => Promise.reject(new Error("layer encoder stopped before the last frame")));
      if (!this.enc!.stdin.write(png)) await Promise.race([new Promise((r) => this.enc!.stdin.once("drain", r)), this.done]);
    }
  }

  async end(): Promise<void> {
    if (!this.enc) return;
    this.enc.stdin.end();
    await this.done;
  }

  kill() {
    this.enc?.kill("SIGKILL");
  }
}

/* ---------------- rendering ---------------- */

const run = limiter(1);

/**
 * Draw layers. Each job gets its file (`out`), its rows (`y`) and how many frames were captured. Looks are measured in
 * the page first; graphics know their rows and their moving moments from their spec.
 */
export async function renderLayers(jobs: LayerJob[]): Promise<LayerStats[]> {
  if (!jobs.length) return [];
  const t0 = performance.now();
  const serveUrl = await remotionBundle();
  const { renderFrames, selectComposition, makeCancelSignal } = await import("@remotion/renderer");
  const frameCount = (j: LayerJob) => (j.still ? 1 : Math.max(1, Math.round(j.duration * j.fps)));

  return withBrowser(async (browser) => {
    const planned: Planned[] = new Array(jobs.length);
    // Looks: laid out once in the page for their rows and their changing frames.
    const toMeasure: Array<{ i: number; job: MeasureJob }> = [];
    jobs.forEach((j, i) => {
      const frames = frameCount(j);
      if (j.still) planned[i] = { job: i, y: 0, h: j.height, changing: [0], frames };
      else if (j.content.comp === "design") toMeasure.push({ i, job: { look: j.content.look, data: j.content.data, width: j.width, height: j.height, fps: j.fps, frames, band: Boolean(j.band) } });
      else {
        const spec = j.content.spec;
        planned[i] = { job: i, y: j.band ? spec.band.y : 0, h: j.band ? spec.band.h : j.height, changing: changingFrames(spec.motion, j.fps, frames), frames };
      }
    });
    if (toMeasure.length) {
      throwIfJobAborted();
      const comp = await selectComposition({ serveUrl, id: "Measure", inputProps: { jobs: toMeasure.map((m) => m.job) } satisfies MeasureProps, puppeteerInstance: browser, chromiumOptions: CHROMIUM, timeoutInMilliseconds: 120_000, logLevel: "error" });
      const results = (comp.props as MeasureProps).results ?? [];
      toMeasure.forEach((m, k) => {
        const r: MeasureResult | undefined = results[k];
        if (!r) throw new Error("the look's drawings couldn't be measured");
        planned[m.i] = { job: m.i, y: r.y, h: r.h, changing: r.changing, frames: m.job.frames };
      });
    }

    // Batches: drawings of the same width, grouped by height.
    const byWidth = new Map<number, number[]>();
    jobs.forEach((j, i) => byWidth.set(j.width, [...(byWidth.get(j.width) ?? []), i]));
    const batches: number[][] = [];
    for (const [width, idx] of byWidth) {
      for (const g of groupByHeight(idx.map((i) => ({ h: planned[i]!.h, n: planned[i]!.changing.length })), width)) batches.push(g.map((k) => idx[k]!));
    }

    const ys = jobs.map(() => 0);
    const signal = jobSignal();
    await Promise.all(
      batches.map((batch) =>
        run(async () => {
          throwIfJobAborted();
          const width = jobs[batch[0]!]!.width;
          const fullH = jobs[batch[0]!]!.height;
          const height = Math.min(fullH, Math.max(2, Math.ceil(Math.max(...batch.map((i) => planned[i]!.h)) / 2) * 2));
          // Looks first, a look's drawings together (its page stays loaded between them), then graphics.
          const order = [...batch].sort((a, b) => {
            const ca = jobs[a]!.content;
            const cb = jobs[b]!.content;
            const ka = ca.comp === "design" ? `0${ca.look}` : "1";
            const kb = cb.comp === "design" ? `0${cb.look}` : "1";
            return ka < kb ? -1 : ka > kb ? 1 : a - b;
          });
          const bjobs: BatchJob[] = [];
          const frames: BatchProps["frames"] = [];
          // Per captured frame: which output, and how many frames it stands for.
          const routes: Array<{ out: number; times: number; last: boolean }> = [];
          const outputs = order.map((i) => new Output(jobs[i]!));
          order.forEach((i, k) => {
            const j = jobs[i]!;
            const p = planned[i]!;
            const y = Math.max(0, Math.min(p.y, fullH - height));
            ys[i] = j.still ? 0 : y;
            bjobs.push({ content: j.content, width: j.width, height: j.height, y: ys[i]! });
            p.changing.forEach((f, c) => {
              const next = p.changing[c + 1] ?? p.frames;
              frames.push([k, f / j.fps]);
              routes.push({ out: k, times: next - f, last: c === p.changing.length - 1 });
            });
          });
          const props = { jobs: bjobs, frames } satisfies BatchProps;
          const { cancelSignal, cancel } = makeCancelSignal();
          const onAbort = () => cancel();
          signal?.addEventListener("abort", onAbort, { once: true });
          // Frames are written in order (they may arrive out of order).
          const pending = new Map<number, Buffer>();
          let next = 0;
          let writing = Promise.resolve();
          const flush = async () => {
            while (pending.has(next)) {
              const buf = pending.get(next)!;
              pending.delete(next);
              const r = routes[next]!;
              next++;
              await outputs[r.out]!.write(buf, r.times);
              if (r.last) await outputs[r.out]!.end();
            }
          };
          const tb = performance.now();
          let firstFrameAt = 0;
          try {
            await renderFrames({
              serveUrl,
              composition: { id: "Layers", width, height, fps: 30, durationInFrames: frames.length, defaultProps: {}, props, defaultCodec: null, defaultOutName: null, defaultVideoImageFormat: null, defaultPixelFormat: null, defaultProResProfile: null, defaultSampleRate: null },
              inputProps: props,
              outputDir: null,
              imageFormat: "png",
              onStart: () => undefined,
              onFrameUpdate: () => undefined,
              onFrameBuffer: (buf, frame) => {
                if (!firstFrameAt) firstFrameAt = performance.now();
                pending.set(frame, buf);
                writing = writing.then(flush);
                return writing;
              },
              puppeteerInstance: browser,
              concurrency: 1,
              cancelSignal,
              chromiumOptions: CHROMIUM,
              timeoutInMilliseconds: 60_000,
              logLevel: "error",
            });
            await writing;
            if (next !== frames.length) throw new Error(`the batch stopped after ${next} of ${frames.length} frames`);
            if (process.env.REMOTION_DEBUG) {
              const end = performance.now();
              console.log(`[remotion] batch ${width}x${height}: ${order.length} drawings, ${frames.length} frames; first frame after ${Math.round(firstFrameAt - tb)} ms, then ${((end - firstFrameAt) / Math.max(1, frames.length - 1)).toFixed(1)} ms a frame`);
            }
          } catch (e) {
            for (const o of outputs) o.kill();
            throw e;
          } finally {
            signal?.removeEventListener("abort", onAbort);
          }
        }),
      ),
    );
    const ms = Math.round(performance.now() - t0);
    return jobs.map((j, i) => ({ frames: frameCount(j), captured: planned[i]!.changing.length, ms, y: ys[i]! }));
  });
}
