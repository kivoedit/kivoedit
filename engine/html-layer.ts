import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Browser, CDPSession, HTTPRequest, Page } from "puppeteer-core";
import { jobSignal, throwIfJobAborted } from "./abort";
import { config } from "./config";
import type { DesignData } from "./design";
import { designPage } from "./design-page";
import { graphicsPage } from "./graphics-page";
import type { GraphicSpec } from "./graphics-spec";
import { limiter } from "./num";

/**
 * Designed looks and motion graphics, drawn in headless Chrome: our own pages (engine/design-page.ts for the looks,
 * engine/graphics-page.ts for the graphics) are stepped through time frame by frame, each frame is captured on a
 * transparent background, and the PNGs are packed straight into a MOV that keeps the alpha channel for FFmpeg to
 * overlay.
 *
 * What keeps it fast on a small server:
 * - one Chrome, kept open between renders (it closes itself when idle), and each page loaded once (fonts and all),
 *   then simply given the next drawing's data;
 * - only the rows a drawing uses are captured: the page is as tall as those rows and the drawing is moved up to them
 *   (looks measure their rows in the page, graphics know theirs from their spec);
 * - a frame that looks like the one before (a hold, or nothing on screen) is never captured again: the page says what
 *   each frame draws, and a repeat writes the last picture again.
 *
 * The pages can't reach anything: they're served from memory on a made-up origin, the fonts from our own folder, and
 * every other request (the network, local files) is refused. Text only ever goes in as text, never as HTML.
 *
 * Chrome is the system Chromium on the server (CHROME_EXECUTABLE=/usr/bin/chromium in the Docker image), or a Chrome
 * Headless Shell already on this machine in development. Nothing is ever downloaded.
 */

/** What a layer draws: a designed look's page with its data, or one of our motion graphics. */
export type LayerContent = { comp: "design"; look: string; data: DesignData } | { comp: "graphic"; spec: GraphicSpec };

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

/** The pages' made-up origin (.invalid never resolves): pages and fonts are answered from memory, nothing else loads. */
const ORIGIN = "https://layers.kivo.invalid";

/** A bundled font's link inside the pages. */
const fontUrl = (file: string) => `${ORIGIN}/fonts/${encodeURIComponent(file)}`;

/* ---------------- Chrome ---------------- */

export function chromeExecutable(): { path: string; shell: boolean } {
  const env = process.env.CHROME_EXECUTABLE || process.env.PUPPETEER_EXECUTABLE_PATH;
  if (env) return { path: env, shell: /headless[-_]shell/i.test(path.basename(env)) };
  // In development: a Chrome Headless Shell (or Chrome for Testing) that Puppeteer's tools put in ~/.cache/puppeteer.
  const win = process.platform === "win32";
  const find = (kind: string, exe: string): string | null => {
    const root = path.join(os.homedir(), ".cache", "puppeteer", kind);
    if (!existsSync(root)) return null;
    for (const version of readdirSync(root).sort().reverse()) {
      const dir = path.join(root, version);
      if (existsSync(path.join(dir, exe))) return path.join(dir, exe);
      for (const sub of readdirSync(dir)) if (existsSync(path.join(dir, sub, exe))) return path.join(dir, sub, exe);
    }
    return null;
  };
  const shell = find("chrome-headless-shell", win ? "chrome-headless-shell.exe" : "chrome-headless-shell");
  if (shell) return { path: shell, shell: true };
  const full = process.platform === "darwin" ? null : find("chrome", win ? "chrome.exe" : "chrome");
  if (full) return { path: full, shell: false };
  throw new Error("no Chrome to draw the looks and graphics with: set CHROME_EXECUTABLE (the Docker image uses /usr/bin/chromium)");
}

/**
 * Chrome as the looks were tuned with: no forced colour profile (it made every capture about 3x slower) and the
 * platform's own font hinting (so text is fitted exactly as before); GPU drawing allowed (software on a server), with no
 * frame-rate limit or vsync, which held each capture to the display's rate. The rest keeps a headless Chrome quiet:
 * no background networking, updates, crash reports or throttling of a page nobody is looking at.
 */
function chromeArgs(shell: boolean): string[] {
  return [
    shell ? "--headless=old" : "--headless=new",
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--no-zygote",
    "--disable-dev-shm-usage",
    "--hide-scrollbars",
    "--mute-audio",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-default-apps",
    "--disable-sync",
    "--disable-background-networking",
    "--disable-component-update",
    "--disable-domain-reliability",
    "--disable-breakpad",
    "--disable-client-side-phishing-detection",
    "--no-pings",
    "--metrics-recording-only",
    "--no-proxy-server",
    "--password-store=basic",
    "--use-mock-keychain",
    "--disable-background-timer-throttling",
    "--disable-backgrounding-occluded-windows",
    "--disable-renderer-backgrounding",
    "--disable-ipc-flooding-protection",
    "--disable-hang-monitor",
    "--ignore-gpu-blocklist",
    "--force-gpu-mem-available-mb=4096",
    ...(process.platform === "win32" ? ["--disable-skia-graphite"] : []),
    "--disable-frame-rate-limit",
    "--disable-gpu-vsync",
    "about:blank",
  ];
}

interface Loaded {
  page: Page;
  cdp: CDPSession;
  width: number;
  height: number;
  used: number;
}

interface Chrome {
  browser: Browser;
  /** Loaded pages, by a hash of their HTML. */
  pages: Map<string, Loaded>;
}

/** Pages kept loaded at once (a look's page, the graphics page...); the least recently used closes first. */
const MAX_PAGES = 4;

let chrome: Promise<Chrome> | null = null;
let users = 0;
let idle: NodeJS.Timeout | null = null;
let tick = 0;

async function launch(): Promise<Chrome> {
  const { default: puppeteer } = await import("puppeteer-core");
  const exe = chromeExecutable();
  const browser = await puppeteer.launch({
    executablePath: exe.path,
    headless: exe.shell ? "shell" : true,
    // Only our flags (Puppeteer's defaults force a colour profile); talk over a pipe, so no debugging port is open.
    ignoreDefaultArgs: true,
    args: chromeArgs(exe.shell),
    pipe: true,
    defaultViewport: null,
    timeout: 60_000,
    protocolTimeout: 120_000,
  });
  return { browser, pages: new Map() };
}

async function withChrome<T>(fn: (c: Chrome) => Promise<T>): Promise<T> {
  users++;
  if (idle) {
    clearTimeout(idle);
    idle = null;
  }
  try {
    chrome ??= launch().catch((e: unknown) => {
      chrome = null;
      throw e;
    });
    return await fn(await chrome);
  } catch (e) {
    // A broken Chrome (or a drawing stopped halfway) is replaced on the next render.
    await closeLayerBrowser();
    throw e;
  } finally {
    users--;
    if (users === 0 && chrome) {
      idle = setTimeout(() => void closeLayerBrowser(), 20_000);
      idle.unref();
    }
  }
}

/** Close the shared Chrome (scripts call this before exiting; the worker lets it close itself when idle). */
export async function closeLayerBrowser(): Promise<void> {
  const c = chrome;
  chrome = null;
  if (idle) {
    clearTimeout(idle);
    idle = null;
  }
  if (c) await c.then((x) => x.browser.close()).catch(() => undefined);
}

/* ---------------- pages ---------------- */

const FONT_TYPES: Record<string, string> = { ".ttf": "font/ttf", ".otf": "font/otf", ".woff": "font/woff", ".woff2": "font/woff2" };
const fonts = new Map<string, Promise<Buffer>>();

function fontBytes(file: string): Promise<Buffer> {
  let got = fonts.get(file);
  if (!got) {
    got = readFile(path.join(config.fontsDir, file));
    got.catch(() => fonts.delete(file));
    fonts.set(file, got);
  }
  return got;
}

/** Answer a page's request: its own HTML, our fonts, nothing else. */
async function serve(req: HTTPRequest, id: string, html: string): Promise<void> {
  const url = req.url();
  try {
    if (url === `${ORIGIN}/${id}.html`) {
      await req.respond({ status: 200, contentType: "text/html; charset=utf-8", body: html });
      return;
    }
    if (url.startsWith(`${ORIGIN}/fonts/`)) {
      const file = decodeURIComponent(url.slice(`${ORIGIN}/fonts/`.length).split(/[?#]/)[0]!);
      const type = FONT_TYPES[path.extname(file).toLowerCase()];
      if (type && path.basename(file) === file) {
        const body = await fontBytes(file).catch(() => null);
        if (body) {
          await req.respond({ status: 200, contentType: type, body });
          return;
        }
      }
    }
    if (url === "about:blank" || url.startsWith("data:")) {
      await req.continue();
      return;
    }
    await req.abort("blockedbyclient");
  } catch {
    // The page closed while its request was being answered.
  }
}

type LayerWindow = Window & {
  __init: (data: unknown) => void;
  __frame: (t: number) => unknown;
  __bounds?: () => { y: number; h: number } | null;
};

interface PageSource {
  id: string;
  html: string;
}

const sources = new Map<string, PageSource>();

/** The page a layer is drawn on: each look's page (with only its fonts), or the graphics page. */
function pageOf(j: LayerJob): PageSource {
  const key = j.content.comp === "design" ? `design:${j.content.look}` : "graphic";
  let src = sources.get(key);
  if (!src) {
    const html = j.content.comp === "design" ? designPage(fontUrl, j.content.look) : graphicsPage(fontUrl);
    src = { id: createHash("sha256").update(html).digest("hex").slice(0, 20), html };
    sources.set(key, src);
  }
  return src;
}

/** A page loaded with its fonts ready (an open one is reused). */
async function pageFor(c: Chrome, { id, html }: PageSource): Promise<Loaded> {
  const open = c.pages.get(id);
  if (open) {
    open.used = ++tick;
    return open;
  }
  while (c.pages.size >= MAX_PAGES) {
    const [oldest] = [...c.pages].sort((a, b) => a[1].used - b[1].used);
    if (!oldest) break;
    c.pages.delete(oldest[0]);
    await oldest[1].page.close().catch(() => undefined);
  }
  const page = await c.browser.newPage();
  try {
    await page.setRequestInterception(true);
    page.on("request", (req) => void serve(req, id, html));
    await page.setViewport({ width: 64, height: 64, deviceScaleFactor: 1 });
    await page.goto(`${ORIGIN}/${id}.html`, { waitUntil: "load", timeout: 60_000 });
    // Every font in before anything is measured: text is fitted to its box, so it must be measured in the real font.
    const failed = await page.evaluate(async () => {
      await Promise.all(Array.from(document.fonts).map((f) => f.load().catch(() => null)));
      await document.fonts.ready;
      return Array.from(document.fonts)
        .filter((f) => f.status !== "loaded")
        .map((f) => `${f.family} ${f.weight}`);
    });
    if (failed.length) throw new Error(`fonts didn't load in the drawing page: ${failed.join(", ")}`);
    // Transparent where nothing is drawn.
    const cdp = await page.createCDPSession();
    await cdp.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
    const loaded: Loaded = { page, cdp, width: 64, height: 64, used: ++tick };
    c.pages.set(id, loaded);
    return loaded;
  } catch (e) {
    await page.close().catch(() => undefined);
    throw e;
  }
}

async function setSize(p: Loaded, width: number, height: number): Promise<void> {
  if (p.width === width && p.height === height) return;
  await p.page.setViewport({ width, height, deviceScaleFactor: 1 });
  p.width = width;
  p.height = height;
}

async function capture(cdp: CDPSession): Promise<Buffer> {
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true, captureBeyondViewport: false, fromSurface: true });
  return Buffer.from(data, "base64");
}

/**
 * Two of the page's own frames (half a second at most), so Chrome has painted it as it now is. Captured straight after
 * a new drawing and a resize, whole 256-px tiles could still be unpainted: see-through squares, held for a whole scene
 * in a still (about 1 still in 8 before this).
 */
function settle(page: Page): Promise<void> {
  return page.evaluate(
    () =>
      new Promise<void>((done) => {
        const late = setTimeout(done, 500);
        requestAnimationFrame(() => requestAnimationFrame(() => (clearTimeout(late), done())));
      }),
  );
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

/* ---------------- drawing ---------------- */

const frameCount = (j: LayerJob) => (j.still ? 1 : Math.max(1, Math.round(j.duration * j.fps)));

/** Draw one layer on its page; returns how many frames were captured and where its rows start. */
async function drawJob(c: Chrome, job: LayerJob): Promise<{ captured: number; y: number }> {
  const p = await pageFor(c, pageOf(job));
  const frames = frameCount(job);
  const H = job.height;
  const data = job.content.comp === "design" ? job.content.data : job.content.spec;
  // Laid out at the edit's full size (every size in the pages is explicit, so the window's height doesn't matter);
  // looks then say which rows they use.
  const measured = await p.page.evaluate(
    (d, look) => {
      const w = window as unknown as LayerWindow;
      document.getElementById("root")!.style.top = "0px";
      w.__init(d);
      return look && w.__bounds ? w.__bounds() : null;
    },
    data as never,
    Boolean(job.band && job.content.comp === "design"),
  );
  const band = !job.band ? null : job.content.comp === "design" ? measured : job.content.spec.band;
  // Captured rows: an even number, inside the frame.
  const h = band ? Math.min(H, Math.max(2, Math.ceil(band.h / 2) * 2)) : H;
  const y = band ? Math.max(0, Math.min(band.y, H - h)) : 0;
  await setSize(p, job.width, h);
  if (y) await p.page.evaluate((top) => void (document.getElementById("root")!.style.top = `${-top}px`), y);
  // Which frames differ from the one before (the page says what each draws), so each picture is captured once.
  const changing = job.still
    ? [0]
    : await p.page.evaluate(
        (fps, n) => {
          const w = window as unknown as LayerWindow;
          const out: number[] = [];
          let last: string | null = null;
          for (let k = 0; k < n; k++) {
            const key = w.__frame(k / fps);
            const s = typeof key === "string" ? key : null;
            if (k === 0 || s === null || s !== last) out.push(k);
            last = s;
          }
          return out;
        },
        job.fps,
        frames,
      );
  const out = new Output(job);
  const signal = jobSignal();
  const kill = () => out.kill();
  signal?.addEventListener("abort", kill, { once: true });
  try {
    for (let i = 0; i < changing.length; i++) {
      throwIfJobAborted();
      const f = changing[i]!;
      await p.page.evaluate((t) => void (window as unknown as LayerWindow).__frame(t), f / job.fps);
      // The first picture follows a new drawing on the page, often at a new size.
      if (i === 0) await settle(p.page);
      await out.write(await capture(p.cdp), (changing[i + 1] ?? frames) - f);
    }
    await out.end();
  } catch (e) {
    out.kill();
    throw e;
  } finally {
    signal?.removeEventListener("abort", kill);
  }
  return { captured: changing.length, y };
}

const run = limiter(1);

/**
 * Draw layers. Each job gets its file (`out`), its rows (`y`) and how many frames were captured. One drawing at a time
 * (the cut-out runs alongside on a small server), a page's drawings one after another so each page loads once.
 * `onDrawn` hears of each finished one.
 */
export function renderLayers(jobs: LayerJob[], onDrawn?: (done: number, total: number) => void): Promise<LayerStats[]> {
  if (!jobs.length) return Promise.resolve([]);
  return run(() =>
    withChrome(async (c) => {
      const t0 = performance.now();
      const ids = jobs.map((j) => pageOf(j).id);
      const order = jobs.map((_, i) => i).sort((a, b) => (ids[a]! < ids[b]! ? -1 : ids[a]! > ids[b]! ? 1 : a - b));
      const done: Array<{ captured: number; y: number }> = new Array(jobs.length);
      let n = 0;
      for (const i of order) {
        throwIfJobAborted();
        done[i] = await drawJob(c, jobs[i]!);
        onDrawn?.(++n, jobs.length);
      }
      const ms = Math.round(performance.now() - t0);
      return jobs.map((j, i) => ({ frames: frameCount(j), captured: done[i]!.captured, ms, y: done[i]!.y }));
    }),
  );
}
