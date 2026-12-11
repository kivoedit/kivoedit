import type { JobStep } from "@/engine/steps";

/**
 * How long an edit has left, learned from the edits before it (the status screen's "about 3–4 min left").
 *
 * Every finished job left its steps with their times (jobs.steps) next to what they depend on: the footage's length
 * (input_seconds), the finished video's (output_seconds) and its look (profile). Each step's time becomes a rate:
 * seconds per second of footage for the steps before planning, per second of finished video for the render and what
 * follows it, and plain seconds for the AI calls. A step's estimate is the middle half of its recent rates (the
 * interquartile mean, so one stuck or fully cached run doesn't swing it) from jobs of the same kind and, in the render,
 * the same look. Bench figures stand in until there is enough history.
 *
 * A running step that counts its work (shots, frames, seconds of video) is timed by its own pace; one that doesn't is
 * given what its history says minus what it has used, and never less than a sixth of that, so a slow step makes the
 * estimate grow instead of showing zero.
 */

/** Cached steps make a change much faster than a first edit, so each kind learns on its own. */
export type JobKind = "generate" | "chat" | "patch" | "edit";
/** A generate job's second and later takes (Shorts, variations): their clips are already read and watched. */
type StatKind = JobKind | "take";

export interface PastJob {
  kind: JobKind;
  steps: JobStep[];
  inputSeconds: number | null;
  outputSeconds: number | null;
  look: string | null;
  /** From start to finish, ms (for estimates made before anything about the job is known). */
  took: number | null;
}

/** A queued or running job, with what is known about it so far (guesses until its own facts arrive). */
export interface LiveJob {
  kind: JobKind;
  status: "queued" | "running";
  steps: JobStep[];
  /** All the footage, seconds: the job's own once its clips are read, else the project's last job's, else null. */
  inputSeconds: number | null;
  /** The finished video, seconds: the job's own once planned, else the version it changes or the length asked for. */
  outputSeconds: number | null;
  look: string | null;
  cutfx: boolean;
  intro: boolean;
  /** Takes the job makes one after another (Generate's variations or Shorts); 1 for a change. */
  takes: number;
  reference: boolean;
}

export interface Estimate {
  /** Seconds left: a range, since edits vary. */
  low: number;
  high: number;
  /** Built from this kind of job's own history (false: from bench figures, so the range is wider). */
  sure: boolean;
}

type Scale = "input" | "output" | "fixed";
const BEFORE_PLAN = new Set(["fetch", "import", "ingest", "voice", "analyze", "transcribe", "track"]);
const FIXED = new Set(["reference", "revise", "plan", "enhance", "render.intro", "render.translate"]);

function scaleOf(key: string): Scale {
  if (FIXED.has(key)) return "fixed";
  if (BEFORE_PLAN.has(key)) return "input";
  // The render and what follows it (quality check, upload) scale with the finished video; so does anything new.
  return "output";
}

/**
 * Bench figures on the server (1.5 CPUs) per second of footage, per second of finished video or in seconds, for steps
 * with too little history. The cut-out and the drawing are most of a styled render.
 */
const BENCH: Record<string, number> = {
  fetch: 0.05,
  import: 0.3,
  ingest: 0.03,
  voice: 0.02,
  analyze: 0.25,
  transcribe: 0.08,
  track: 0.15,
  reference: 25,
  revise: 4,
  plan: 8,
  enhance: 4,
  "render.shots": 0.6,
  "render.intro": 15,
  "render.graphics": 0.3,
  "render.look.join": 0.05,
  "render.look.probe": 0.1,
  "render.look.matte": 8,
  "render.look.draw": 3,
  "render.cutfx.join": 0.05,
  "render.cutfx.judge": 0.5,
  "render.cutfx.matte": 5.5,
  "render.translate": 3,
  "render.sfx": 0.02,
  "render.final": 0.6,
  qc: 0.05,
  save: 0.05,
};
/** A change reuses what the first edit read, watched and rendered: its steps before planning are near instant. */
const CACHED_KINDS = new Set<StatKind>(["chat", "patch", "edit", "take"]);

/** Whole jobs, seconds, when nothing about the job is known yet: [no look, with a look]. */
const BENCH_TOTAL: Record<JobKind, [number, number]> = { generate: [150, 420], chat: [45, 240], patch: [40, 240], edit: [25, 120] };

/** The steps a job runs, in order. "a+b" run side by side. Missing ones are skipped (see `wanted`). */
const SEQUENCE: Record<StatKind, string[]> = {
  generate: ["fetch", "reference", "ingest", "voice", "analyze", "transcribe", "plan", "enhance+track", "render", "qc", "save"],
  take: ["ingest", "voice", "analyze", "transcribe", "plan", "enhance+track", "render", "qc", "save"],
  chat: ["fetch", "ingest", "voice", "analyze", "transcribe", "revise", "plan", "enhance+track", "render", "qc", "save"],
  patch: ["fetch", "ingest", "voice", "analyze", "transcribe", "plan", "enhance+track", "render", "qc", "save"],
  edit: ["fetch", "ingest", "transcribe", "track", "render", "qc", "save"],
};

/** The parts of a step that has parts, from what the job will render. */
const PARTS: Record<string, (j: LiveJob) => string[]> = {
  render: (j) => ["shots", ...(j.intro ? ["intro"] : []), ...(j.look ? ["look"] : []), ...(j.cutfx ? ["cutfx"] : []), "graphics", "sfx", "final"],
  "render.look": () => ["join", "probe", "matte", "draw"],
  "render.cutfx": () => ["join", "judge", "matte"],
};

/** Samples kept per key (the newest). */
const KEEP = 40;
/** Fewer samples than this and the next, broader key is asked. */
const ENOUGH = 2;
/** The footage or video length assumed when nothing better is known, seconds. */
const ASSUMED_SECONDS = 30;

/** The middle half's mean (the median below four samples). */
export function iqm(xs: readonly number[]): number {
  if (!xs.length) return 0;
  const a = [...xs].sort((x, y) => x - y);
  if (a.length < 4) {
    const m = a.length >> 1;
    return a.length % 2 ? a[m]! : (a[m - 1]! + a[m]!) / 2;
  }
  const mid = a.slice(Math.floor(a.length / 4), Math.ceil((a.length * 3) / 4));
  return mid.reduce((s, x) => s + x, 0) / mid.length;
}

/** What the history taught: rates per key ("kind|key", "kind|look|key", "*|key"...) and whole-job times. */
export interface Learned {
  rates: Map<string, number[]>;
  totals: Map<string, number[]>;
}

/** Learn from finished jobs, newest first. */
export function learn(history: readonly PastJob[]): Learned {
  const rates = new Map<string, number[]>();
  const totals = new Map<string, number[]>();
  const add = (m: Map<string, number[]>, k: string, v: number) => {
    const a = m.get(k);
    if (!a) m.set(k, [v]);
    else if (a.length < KEEP) a.push(v);
  };
  for (const j of history) {
    for (const s of j.steps) {
      if (s.e === undefined || s.failed) continue;
      const scale = scaleOf(s.k);
      const by = scale === "input" ? j.inputSeconds : scale === "output" ? j.outputSeconds : 1;
      if (!by || by <= 0) continue;
      const rate = (s.e - s.s) / 1000 / Math.max(1, by);
      const kind: StatKind = s.take ? "take" : j.kind;
      add(rates, `${kind}|${s.k}`, rate);
      add(rates, `*|${s.k}`, rate);
      if (s.k.startsWith("render")) {
        const look = j.look ?? "none";
        add(rates, `${kind}|${look}|${s.k}`, rate);
        add(rates, `*|${look}|${s.k}`, rate);
      }
    }
    if (j.took && j.took > 0) {
      add(totals, `${j.kind}|${j.look ? "look" : "none"}`, j.took / 1000);
      add(totals, j.kind, j.took / 1000);
    }
  }
  return { rates, totals };
}

/** A step's rate for this job: the narrowest key with enough samples, else the bench figure. */
function rateOf(L: Learned, kind: StatKind, key: string, look: string | null): { rate: number; sure: boolean } {
  const render = key.startsWith("render");
  const lk = look ?? "none";
  // Later takes: their steps before planning are cached like a change's; their render is a first render.
  const kinds: StatKind[] = kind === "take" ? ["take", BEFORE_PLAN.has(key) ? "patch" : "generate"] : [kind];
  // In the render the look matters more than the kind of job: same look first, any kind, before any look.
  const tries = render
    ? [...kinds.map((k) => `${k}|${lk}|${key}`), `*|${lk}|${key}`, ...kinds.map((k) => `${k}|${key}`), `*|${key}`]
    : [...kinds.map((k) => `${k}|${key}`), ...(CACHED_KINDS.has(kind) && BEFORE_PLAN.has(key) ? [] : [`*|${key}`])];
  // (Any kind of job is never asked about a change's cached reading: first edits' uncached reading would swamp it.)
  for (const t of tries) {
    const a = L.rates.get(t);
    if (a && a.length >= ENOUGH) return { rate: iqm(a), sure: true };
  }
  const bench = BENCH[key] ?? 0.2;
  const cached = CACHED_KINDS.has(kind);
  return { rate: cached && BEFORE_PLAN.has(key) ? bench * 0.05 : cached && render ? bench * 0.6 : bench, sure: false };
}

/** The latest record of a step in one take. */
function recordOf(steps: readonly JobStep[], key: string, take: number): JobStep | undefined {
  for (let i = steps.length - 1; i >= 0; i--) {
    const s = steps[i]!;
    if (s.k === key && (s.take ?? 0) === take) return s;
  }
  return undefined;
}

/** Whether a step in the sequence will run for this job. */
function wanted(key: string, j: LiveJob, take: number): boolean {
  if (key === "reference") return j.reference && take === 0;
  return true;
}

interface Sum {
  s: number;
  sure: boolean;
}

/** What one step has left, seconds (0 once it ended). */
function left(L: Learned, j: LiveJob, kind: StatKind, key: string, take: number, now: number): Sum {
  const rec = recordOf(j.steps, key, take);
  if (rec?.e !== undefined) return { s: 0, sure: true };
  const parts = PARTS[key]?.(j);
  const expected = (): Sum => {
    // A step with parts that hasn't started: its own history for this look when there's enough, else its parts'.
    if (parts) {
      const own = L.rates.get(`${kind}|${j.look ?? "none"}|${key}`);
      if (own && own.length >= ENOUGH) return { s: iqm(own) * scaleBy(j, key), sure: true };
      return sumOf(parts.map((p) => left(L, { ...j, steps: [] }, kind, `${key}.${p}`, take, now)));
    }
    const r = rateOf(L, kind, key, j.look);
    return { s: r.rate * scaleBy(j, key), sure: r.sure };
  };
  if (!rec) return expected();
  // Running, with parts: what its parts have left.
  if (parts) return sumOf(parts.map((p) => left(L, j, kind, `${key}.${p}`, take, now)));
  const e = expected();
  const used = Math.max(0, (now - rec.s) / 1000);
  const byHistory = Math.max(e.s - used, e.s / 6);
  if (rec.total && rec.done && rec.done > 0 && rec.total > 0) {
    // Its own pace, trusted more the further along it is.
    const f = Math.min(1, rec.done / rec.total);
    const byPace = (used * (rec.total - rec.done)) / rec.done;
    return { s: f * byPace + (1 - f) * byHistory, sure: e.sure };
  }
  return { s: byHistory, sure: e.sure };
}

function scaleBy(j: LiveJob, key: string): number {
  const scale = scaleOf(key);
  if (scale === "fixed") return 1;
  const v = scale === "input" ? j.inputSeconds : j.outputSeconds;
  return Math.max(1, v ?? ASSUMED_SECONDS);
}

function sumOf(xs: Sum[]): Sum {
  return { s: xs.reduce((a, x) => a + x.s, 0), sure: xs.every((x) => x.sure) };
}

/**
 * What one take has left: its steps in order, side-by-side steps counted once (the longer). A step that never ran
 * while a later one did was skipped (no clips to fetch, say).
 */
function takeLeft(L: Learned, j: LiveJob, kind: StatKind, take: number, now: number): Sum {
  const seq = SEQUENCE[kind];
  let reached = -1;
  seq.forEach((item, i) => {
    if (item.split("+").some((k) => recordOf(j.steps, k, take))) reached = i;
  });
  const out: Sum[] = [];
  for (const [i, item] of seq.entries()) {
    const keys = item.split("+").filter((k) => wanted(k, j, take) && (i >= reached || recordOf(j.steps, k, take)));
    if (!keys.length) continue;
    const parts = keys.map((k) => left(L, j, kind, k, take, now));
    out.push(parts.reduce((a, b) => (b.s > a.s ? b : a)));
  }
  return sumOf(out);
}

/** Seconds a whole job of this kind takes, from history (for jobs nothing is known about yet). */
export function typicalTotal(L: Learned, kind: JobKind, look: boolean): Sum {
  for (const k of [`${kind}|${look ? "look" : "none"}`, kind]) {
    const a = L.totals.get(k);
    if (a && a.length >= ENOUGH) return { s: iqm(a), sure: true };
  }
  return { s: BENCH_TOTAL[kind][look ? 1 : 0], sure: false };
}

/** Seconds left for a queued or running job, as a single figure with how sure it is. */
export function secondsLeft(L: Learned, j: LiveJob, now: number, startedAt: number | null = null): Sum {
  const take = j.steps.reduce((m, s) => Math.max(m, s.take ?? 0), 0);
  // Nothing measured yet (still queued, or fetching the clips of a first edit): the typical whole job.
  if (j.inputSeconds === null && j.kind === "generate") {
    const t = typicalTotal(L, j.kind, Boolean(j.look));
    const used = j.status === "running" && startedAt ? Math.max(0, (now - startedAt) / 1000) : 0;
    const one = Math.max(t.s - used, t.s / 6);
    // Later takes reuse the reading and watching: about the take's planning and render.
    const rest = (j.takes - 1) * takeLeft(L, { ...j, steps: [], inputSeconds: ASSUMED_SECONDS }, "take", 1, now).s;
    return { s: one + rest, sure: t.sure };
  }
  const kind: StatKind = take > 0 ? "take" : j.kind;
  const now0 = takeLeft(L, j, kind, take, now);
  const more: Sum[] = [];
  for (let t = take + 1; t < j.takes; t++) more.push(takeLeft(L, { ...j, steps: [] }, "take", t, now));
  return sumOf([now0, ...more]);
}

/** Turn a figure into the range shown: tighter when history backs it. */
export function rangeOf(x: Sum): Estimate {
  const [lo, hi] = x.sure ? [0.85, 1.25] : [0.7, 1.6];
  const low = Math.max(0, x.s * lo);
  return { low: Math.round(low), high: Math.round(Math.max(x.s * hi, low + 15)), sure: x.sure };
}
