import type { BuddyId } from "@/components/brand/buddy-art";
import type { KivoCharacter, KivoMood } from "@/components/brand/kivo-art";
import type { JobStep } from "@/engine/steps";
import type { Estimate, JobKind } from "./eta";

/**
 * A job's status as the "Kivo is editing" screen shows it (GET /api/jobs/:id): its steps grouped into the phases a
 * person follows, each with what it is doing right now and how long it took, the time left, and who's on screen.
 * Pure, so the server builds it and the screen only draws it.
 */

export type PhaseId = "fetch" | "reference" | "watch" | "listen" | "plan" | "shots" | "look" | "polish";

export interface Phase {
  id: PhaseId;
  label: string;
  /** stopped: it was running when the job failed. */
  state: "done" | "running" | "pending" | "stopped";
  /** Epoch ms, on the server's clock (JobStatus.now). */
  start?: number;
  end?: number;
  /** What it is doing right now, or what it found ("3 of 5 clips", "Kept 8 moments · 31 s"). */
  detail?: string;
}

export interface JobStatus {
  id: string;
  kind: JobKind;
  status: "queued" | "running" | "done" | "failed";
  progress: number;
  phases: Phase[];
  /** Seconds left as of `now`, the wait for a free editor included; null once it's over. */
  eta: Estimate | null;
  /** Jobs that run before this one (while queued). */
  ahead: number;
  /** The take being made, from 0, of `takes` (Generate's variations or a batch of Shorts). */
  take: number;
  takes: number;
  shorts: boolean;
  /** The plan is ready, so the editor can play it while it renders. */
  planned: boolean;
  /** Who's on screen and what they're doing: one of the crew, or the style's own knitted friend. */
  mascot: { character: KivoCharacter | BuddyId; mood: KivoMood };
  /** Why it failed, in words for the person (the project's error). */
  error: string | null;
  /** Failed because its owner pressed Stop (lib/job-stop.ts): nothing went wrong. */
  stopped: boolean;
  /** The server's clock, epoch ms: the phases' times are on it. */
  now: number;
}

interface Def {
  id: PhaseId;
  has: (k: string) => boolean;
  character: KivoCharacter;
  mood: KivoMood;
}

/** In the order they run. The render's steps run shots → look and graphics (side by side) → final pass. */
const DEFS: Def[] = [
  { id: "fetch", has: (k) => k === "fetch" || k === "import", character: "kivo", mood: "think" },
  { id: "reference", has: (k) => k === "reference", character: "kivo", mood: "think" },
  { id: "watch", has: (k) => k === "ingest" || k === "voice" || k === "analyze", character: "kivo", mood: "think" },
  { id: "listen", has: (k) => k === "transcribe", character: "cap", mood: "listen" },
  { id: "plan", has: (k) => k === "agent" || k === "revise" || k === "plan" || k === "enhance" || k === "track", character: "snip", mood: "think" },
  { id: "shots", has: (k) => k === "render.shots", character: "snip", mood: "snip" },
  {
    id: "look",
    has: (k) => k === "render.intro" || k === "render.graphics" || k.startsWith("render.look") || k.startsWith("render.cutfx"),
    character: "hue",
    mood: "paint",
  },
  {
    id: "polish",
    has: (k) => k === "render.translate" || k === "render.sfx" || k === "render.final" || k === "qc" || k === "agent.review" || k === "save",
    character: "beat",
    mood: "render",
  },
];

export interface PhaseFacts {
  kind: JobKind;
  status: JobStatus["status"];
  take: number;
  /** Will draw around the person (a look, cut-out effects or the Character intro). */
  look: boolean;
  /** Will draw graphics (only matters without a look: the phase is then "Drawing the graphics"). */
  graphics: boolean;
  reference: boolean;
  /** The plan, once made: how many moments it kept and how long the video is. */
  planned: { shots: number; seconds: number } | null;
}

function labelOf(id: PhaseId, f: PhaseFacts): string {
  switch (id) {
    case "fetch":
      return "Getting your clips";
    case "reference":
      return "Studying your reference video";
    case "watch":
      return "Watching your clips";
    case "listen":
      return "Listening to what's said";
    case "plan":
      return f.kind === "chat" ? "Planning the change" : "Planning the edit";
    case "shots":
      return "Cutting your shots";
    case "look":
      return f.look ? "Designing the look" : "Drawing the graphics";
    case "polish":
      return "Final polish";
  }
}

/** The phases a job of this kind goes through, shown ahead of time (others show once they've run and took a while). */
function expectedOf(f: PhaseFacts): Set<PhaseId> {
  const render: PhaseId[] = ["shots", ...(f.look || f.graphics ? (["look"] as const) : []), "polish"];
  if (f.kind === "generate" && f.take === 0) return new Set([...(f.reference ? (["reference"] as const) : []), "watch", "listen", "plan", ...render]);
  if (f.kind === "edit") return new Set(render);
  return new Set(["plan", ...render]);
}

const pct = (s: JobStep) => (s.total ? `${Math.min(99, Math.floor(((s.done ?? 0) / s.total) * 100))}%` : "");
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const running = (ss: JobStep[], k: string | ((k: string) => boolean)) => ss.find((s) => s.e === undefined && (typeof k === "string" ? s.k === k : k(s.k)));
const last = (ss: JobStep[], k: string) => ss.filter((s) => s.k === k).at(-1);

/** "About 3–4 min left", for a range of seconds (already counted down to now). */
export function etaLabel(low: number, high: number): string {
  if (high <= 40) return "Less than a minute left";
  if (high <= 90) return "About a minute left";
  const lo = Math.max(1, Math.round(low / 60));
  const hi = Math.max(lo, Math.round(high / 60));
  return lo === hi ? `About ${lo} min left` : `About ${lo}–${hi} min left`;
}

/** How long a whole edit takes, before it starts: "under a minute", "about a minute", "about 3–5 min". */
export function aboutLabel(low: number, high: number): string {
  if (high <= 40) return "under a minute";
  if (high <= 90) return "about a minute";
  const lo = Math.max(1, Math.round(low / 60));
  const hi = Math.max(lo, Math.round(high / 60));
  return lo === hi ? `about ${lo} min` : `about ${lo}–${hi} min`;
}

/** Seconds as "31 s" or "1 min 5 s". */
export function shortSeconds(s: number): string {
  const r = Math.round(s);
  if (r < 60) return `${r} s`;
  const m = Math.floor(r / 60);
  const rest = r % 60;
  return rest ? `${m} min ${rest} s` : `${m} min`;
}

function detailOf(id: PhaseId, ss: JobStep[], live: boolean, f: PhaseFacts): string | undefined {
  switch (id) {
    case "watch": {
      const a = last(ss, "analyze");
      if (a?.total && a.total > 1) return live ? `${a.done ?? 0} of ${a.total} clips` : plural(a.total, "clip");
      return undefined;
    }
    case "listen": {
      const t = last(ss, "transcribe");
      return live && t?.total && t.total > 1 ? `${t.done ?? 0} of ${t.total} clips` : undefined;
    }
    case "plan": {
      if (live) {
        // The AI editor says what it's doing as it goes ("Cutting pauses", "Adding a title"); on a first edit it's the
        // director, making the edit from the draft.
        const agent = running(ss, "agent");
        if (agent) return agent.note ?? (f.kind === "chat" ? "Reading your request" : "Directing the edit");
        if (running(ss, "revise")) return "Reading your request";
        if (running(ss, "plan")) return "Choosing the best moments";
        return "Adding zooms, emojis and B-roll";
      }
      return f.planned ? `Kept ${plural(f.planned.shots, "moment")} · ${shortSeconds(f.planned.seconds)}` : undefined;
    }
    case "shots": {
      const s = last(ss, "render.shots");
      if (!s?.total) return undefined;
      return live ? `Shot ${Math.min(s.total, (s.done ?? 0) + 1)} of ${s.total}` : plural(s.total, "shot");
    }
    case "look": {
      if (!live) return undefined;
      const matte = running(ss, "render.look.matte");
      if (matte) return `Cutting you out${matte.total ? ` · ${pct(matte)}` : ""}`;
      const draw = running(ss, "render.look.draw");
      if (draw) return `Drawing the look${draw.total ? ` · ${pct(draw)}` : ""}`;
      const outline = running(ss, "render.cutfx.matte");
      if (outline) return `Tracing your outline${outline.total ? ` · ${pct(outline)}` : ""}`;
      if (running(ss, "render.cutfx.judge")) return "Finding the shots you're in";
      if (running(ss, "render.intro")) return "Making the intro";
      const g = running(ss, "render.graphics");
      if (g) return g.total ? `Graphics ${Math.min(g.total, (g.done ?? 0) + 1)} of ${g.total}` : "Drawing the graphics";
      return running(ss, (k) => k.startsWith("render.look")) ? "Getting the look ready" : undefined;
    }
    case "polish": {
      if (!live) return undefined;
      const fin = running(ss, "render.final");
      if (fin) return `Putting it all together${fin.total ? ` · ${pct(fin)}` : ""}`;
      if (running(ss, "qc")) return "Checking the video";
      const review = running(ss, "agent.review");
      if (review) return review.note ?? "Checking the result";
      if (running(ss, "save")) return "Saving your video";
      if (running(ss, "render.translate")) return "Translating the captions";
      if (running(ss, "render.sfx")) return "Adding the sound";
      return undefined;
    }
    default:
      return undefined;
  }
}

/** A phase that ran this fast is a cached step: not worth a line unless it's one the job always shows. */
const INSTANT_MS = 1500;

/** The phases of the take being made, in order, with their state, times and details. */
export function phasesOf(steps: readonly JobStep[], f: PhaseFacts): Phase[] {
  const mine = steps.filter((s) => (s.take ?? 0) === f.take);
  const expected = expectedOf(f);
  const over = f.status === "done" || f.status === "failed";
  const out: Phase[] = [];
  for (const d of DEFS) {
    const ss = mine.filter((s) => d.has(s.k));
    const label = labelOf(d.id, f);
    if (!ss.length) {
      if (expected.has(d.id) && f.status !== "done") out.push({ id: d.id, label, state: "pending" });
      continue;
    }
    const live = ss.some((s) => s.e === undefined);
    const start = Math.min(...ss.map((s) => s.s));
    const end = live ? undefined : Math.max(...ss.map((s) => s.e ?? s.s));
    if (!live && !expected.has(d.id) && end! - start < INSTANT_MS) continue;
    out.push({
      id: d.id,
      label,
      state: live ? (over ? "stopped" : "running") : "done",
      start,
      ...(end === undefined ? {} : { end }),
      ...((): { detail?: string } => {
        const detail = detailOf(d.id, ss, live && !over, f);
        return detail ? { detail } : {};
      })(),
    });
  }
  // A phase that never ran while a later one did was skipped (no graphics after all, say).
  let later = false;
  for (let i = out.length - 1; i >= 0; i--) {
    if (out[i]!.state !== "pending") later = true;
    else if (later) out.splice(i, 1);
  }
  return out;
}

/** What the job is doing, in a few words ("Designing the look · Cutting you out · 42%"), or null once it's over. */
export function stepText(s: Pick<JobStatus, "status" | "phases">): string | null {
  if (s.status === "queued") return "Waiting for a free editor";
  const p = s.phases.find((x) => x.state === "running");
  return p ? (p.detail ? `${p.label} · ${p.detail}` : p.label) : null;
}

/**
 * Who's on screen: the friend whose part is running, cheering at the end, "oops" on a failure. With a style that has
 * its own knitted friend (`buddy`, components/brand/buddy-art.ts), that friend directs the edit, designs its look and
 * cheers at the end; the crew still do the listening, cutting and sound.
 */
export function mascotOf(status: JobStatus["status"], phases: readonly Phase[], buddy: BuddyId | null = null): JobStatus["mascot"] {
  const lead = buddy ?? "kivo";
  if (status === "done") return { character: lead, mood: "cheer" };
  if (status === "failed") return { character: "kivo", mood: "oops" };
  if (status === "queued") return { character: lead, mood: "idle" };
  const now = phases.find((p) => p.state === "running") ?? phases.filter((p) => p.state === "done").at(-1);
  const d = now && DEFS.find((x) => x.id === now.id);
  if (buddy && d && (d.id === "plan" || d.id === "look")) return { character: buddy, mood: d.id === "plan" ? "think" : "paint" };
  return d ? { character: d.character, mood: d.mood } : { character: lead, mood: "think" };
}
