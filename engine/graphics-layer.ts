import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { SubjectBox } from "./cutout";
import { ASS_ONLY, graphicSpecs } from "./graphics-spec";
import { renderLayers, type LayerJob } from "./html-layer";
import { fileIntoCache, fromCache, jsonIntoCache, keyOf, readCachedJson } from "./render-cache";
import type { EDL, Graphic } from "./types";

/**
 * The edit's motion graphics (hook titles, callouts, counters, lists, big words, end cards), drawn in Chrome
 * (engine/graphics-page.ts, through engine/html-layer.ts) as transparent layers for the final pass, under the captions. Each graphic is its own drawing,
 * kept in the project's render cache by what it's drawn from: a new version redraws only the graphics that changed.
 * The progress bar stays in the libass layer (engine/graphics.ts).
 */

export interface GraphicLayer {
  file: string;
  /** Where its rows start in the frame. */
  y: number;
  /** When it shows (seconds on the edit's timeline). */
  start: number;
  end: number;
}

export interface PreparedGraphics {
  layers: GraphicLayer[];
  /** Graphic types drawn here (left out of the libass layer). */
  drawn: Set<Graphic["type"]>;
  captured: number;
  made: number;
  reused: number;
  ms: number;
}

let version: Promise<string> | null = null;

/** A hash of how graphics are drawn: a change to the page or the specs draws every graphic again. */
function graphicsVersion(): Promise<string> {
  version ??= (async () => {
    const h = createHash("sha256");
    for (const f of ["engine/graphics-page.ts", "engine/graphics-spec.ts"]) {
      const p = path.resolve(/*turbopackIgnore: true*/ f);
      h.update(f);
      if (existsSync(p)) h.update(await readFile(p));
    }
    return h.digest("hex").slice(0, 12);
  })();
  return version;
}

/** Whether any of these graphics is drawn in Chrome (the rest go to the libass layer). */
export const hasDrawnGraphics = (graphics: Graphic[]) => graphics.some((g) => !ASS_ONLY.has(g.type));

export async function prepareGraphics(
  edl: EDL,
  graphics: Graphic[],
  dir: string,
  cache: { dir: string },
  introBox: SubjectBox | null,
  onDrawn?: (done: number, total: number) => void,
): Promise<PreparedGraphics> {
  const t0 = performance.now();
  const specs = graphicSpecs(edl, graphics, introBox);
  const v = await graphicsVersion();
  const named = specs.map((spec) => ({ spec, name: `gfx-${keyOf({ v, spec, fps: edl.fps })}` }));
  const found = new Map<string, { file: string; y: number }>();
  await Promise.all(
    named.map(async ({ name }) => {
      const got = await fromCache(cache.dir, [`${name}.json`, `${name}.mov`]);
      const meta = got ? await readCachedJson<{ y: number }>(got[0]!) : null;
      if (got && meta) found.set(name, { file: got[1]!, y: meta.y });
    }),
  );
  const missing = named.filter((n, i) => !found.has(n.name) && named.findIndex((m) => m.name === n.name) === i);
  const jobs: LayerJob[] = missing.map(({ spec, name }) => ({ content: { comp: "graphic", spec }, width: edl.width, height: edl.height, fps: edl.fps, duration: spec.end - spec.start, band: true, out: path.join(dir, `${name}.mov`) }));
  const stats = await renderLayers(jobs, onDrawn);
  await Promise.all(
    missing.map(async ({ name }, i) => {
      const y = stats[i]?.y ?? 0;
      const file = await fileIntoCache(cache.dir, `${name}.mov`, jobs[i]!.out);
      await jsonIntoCache(cache.dir, `${name}.json`, { y });
      found.set(name, { file, y });
    }),
  );
  const drawn = new Set<Graphic["type"]>(graphics.filter((g) => !ASS_ONLY.has(g.type)).map((g) => g.type));
  return {
    layers: named.map(({ spec, name }) => ({ ...found.get(name)!, start: spec.start, end: Math.min(edl.duration, spec.end) })),
    drawn,
    captured: stats.reduce((s, x) => s + x.captured, 0),
    made: missing.length,
    reused: named.length - missing.length,
    ms: Math.round(performance.now() - t0),
  };
}
