import { z } from "zod";
import { lookSays } from "./design";
import { sanitizeGraphics } from "./graphics";
import { footageAt } from "./motion";
import { isFillerWord } from "./plan-rules";
import { followShots } from "./timeline";
import { ASPECTS, CAPTION_POSITIONS, CAPTION_STYLE_IDS, EFFECTS, GRAPHIC_TYPES, GRAPHIC_VARIANTS, ShotSchema, TRANSITIONS, footageRate, shotDuration, type EDL, type EditOptions, type Graphic, type ManualEdit, type Shot } from "./types";

/**
 * Precise timeline operations, for agents: the MCP server's (lib/timeline-ops.ts) and KivoEdit's own AI editor
 * (engine/agent-tools.ts). The same hand edits the timeline editor makes, plus cuts by time. Shots, graphics and caption
 * words are numbered from 1 as the timeline is listed (describeTimeline), and times are seconds on that listed timeline.
 * All numbers and times refer to the timeline *before* the operations run; operations apply in order. The result is one
 * hand edit: rendered exactly, no AI, free.
 */

/** An operation that can't be done, with a message for whoever asked (the MCP server answers with it as a 400). */
export class TimelineOpError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TimelineOpError";
  }
}

/**
 * A version's timeline as the timeline editor and agents see it: exact shots, text, caption settings, the caption words
 * (with where each was spoken, so corrections stick) and the source clips. `names`: the uploads' names, for versions that
 * don't store their sources.
 */
export function timelineFromEdl(versionId: string, edl: EDL, options: Pick<EditOptions, "design" | "graphics"> | null, names: string[] = []) {
  return {
    versionId,
    duration: edl.duration,
    width: edl.width,
    height: edl.height,
    // Every field a shot has (speed ramps and the Character intro included), so a hand edit sends back exactly what it
    // didn't change. Anything else on a stored shot is dropped.
    shots: edl.shots.map((s): Shot => {
      const r = ShotSchema.safeParse(s);
      return r.success ? r.data : s;
    }),
    graphics: (edl.graphics ?? []).map((g) => ({ type: g.type, start: g.start, end: g.end, text: g.text ?? "", value: g.value, items: g.items, ...(g.variant ? { variant: g.variant } : {}) })),
    captions: { enabled: edl.captions.enabled, style: edl.captions.style, position: edl.captions.position ?? "bottom", size: edl.captions.size ?? 1 },
    words: (edl.words ?? []).map((w) => ({ start: w.start, end: w.end, text: w.text, assetId: w.assetId, src: w.src })),
    music: edl.music ? { trackId: edl.music.trackId, volume: edl.music.volume } : null,
    originalAudioVolume: edl.originalAudioVolume,
    sfx: edl.sfx !== false,
    finish: { broll: edl.finish?.broll ?? true, emojis: edl.finish?.emojis ?? true, zooms: edl.finish?.zooms ?? true, brollCount: edl.broll?.length ?? 0, emojiCount: edl.emojis?.length ?? 0, zoomCount: edl.zooms?.length ?? 0, credits: [...new Set((edl.broll ?? []).map((b) => b.credit).filter((c): c is string => Boolean(c)))] },
    // Engine ids follow upload order (a1, a2, …).
    sources: edl.sources ?? names.map((name, i) => ({ id: `a${i + 1}`, name, duration: 0, width: 0, height: 0, hasAudio: true })),
    transcriptAvailable: Boolean(edl.words?.length),
    /** The look shows every word itself (Headline), so the captions aren't drawn while it's on. */
    lookShowsWords: lookSays(edl),
    /** How the render places graphics on this video (engine/derive.ts: sanitizeGraphics). */
    graphicRules: { talking: Boolean(edl.talking), dense: (options?.design ?? "none") !== "none" && options?.graphics !== "off" },
  };
}
export type Timeline = ReturnType<typeof timelineFromEdl>;

const n = z.number().int().min(1);
const sec = z.number().min(0).max(4 * 3600);

export const TimelineOpSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("delete_shot"), shot: n }),
  z.object({ op: z.literal("move_shot"), shot: n, to: n }),
  z.object({ op: z.literal("trim_shot"), shot: n, start: sec.optional(), end: sec.optional() }),
  z.object({ op: z.literal("set_shot"), shot: n, fit: z.enum(["crop", "blur"]).optional(), stabilize: z.boolean().optional(), effect: z.enum(EFFECTS).optional(), transition: z.enum(TRANSITIONS).optional(), speed: z.number().min(0.5).max(2).optional(), ramp: z.boolean().optional(), sound: z.boolean().optional(), framing: z.number().min(0).max(1).optional(), strength: z.number().min(0.2).max(1).optional() }),
  z.object({ op: z.literal("split_shot"), shot: n, at: z.number().min(0.2) }),
  z.object({ op: z.literal("add_shot"), clip: z.string().regex(/^a\d{1,3}$/), start: sec, end: sec, after: z.number().int().min(0).optional() }),
  z.object({ op: z.literal("cut_range"), start: sec, end: sec }),
  z.object({ op: z.literal("keep_ranges"), ranges: z.array(z.object({ start: sec, end: sec })).min(1).max(50) }),
  z.object({ op: z.literal("tighten"), max_pause: z.number().min(0.15).max(2).optional(), fillers: z.boolean().optional(), shots: z.array(n).min(1).max(300).optional() }),
  z.object({ op: z.literal("set_captions"), enabled: z.boolean().optional(), style: z.enum(CAPTION_STYLE_IDS).optional(), position: z.enum(CAPTION_POSITIONS).optional(), size: z.number().min(0.6).max(1.6).optional() }),
  z.object({ op: z.literal("fix_caption"), word: n, text: z.string().max(60) }),
  z.object({ op: z.literal("add_text"), type: z.enum(GRAPHIC_TYPES), text: z.string().max(80).default(""), start: sec, end: sec, value: z.string().max(16).optional(), items: z.array(z.string().max(42)).max(5).optional(), variant: z.enum(GRAPHIC_VARIANTS).optional() }),
  z.object({ op: z.literal("edit_text"), text_index: n, type: z.enum(GRAPHIC_TYPES).optional(), text: z.string().max(80).optional(), start: sec.optional(), end: sec.optional(), value: z.string().max(16).optional(), items: z.array(z.string().max(42)).max(5).optional(), variant: z.enum(GRAPHIC_VARIANTS).optional() }),
  z.object({ op: z.literal("remove_text"), text_index: n }),
  z.object({ op: z.literal("set_audio"), music: z.boolean().optional(), music_volume: z.number().min(0).max(1.5).optional(), new_track: z.boolean().optional(), clip_volume: z.number().min(0).max(2).optional(), sfx: z.boolean().optional() }),
  z.object({ op: z.literal("set_finish"), broll: z.boolean().optional(), emojis: z.boolean().optional(), zooms: z.boolean().optional() }),
  z.object({ op: z.literal("set_format"), format: z.enum(ASPECTS) }),
]);
export type TimelineOp = z.infer<typeof TimelineOpSchema>;
export const TIMELINE_OPS = TimelineOpSchema.options.map((o) => o.shape.op.value);
export const TimelineOpsSchema = z.array(TimelineOpSchema).min(1, "Give at least one operation.").max(100);

/** Shortest shot the timeline keeps (seconds on screen). */
const MIN_SHOT = 0.2;
/** Longest pause tighten leaves by default (seconds on screen). */
const DEFAULT_MAX_PAUSE = 0.3;
/** Silence shorter than this isn't worth a cut (seconds on screen, about two frames). */
const MIN_CUT = 0.06;
const MAX_GRAPHICS = 40;

/** Where each shot sits on the timeline as listed: its start and end (timeline seconds). */
export function shotSpans(shots: readonly Shot[]) {
  let t = 0;
  return shots.map((s) => {
    const d = Math.max(shotDuration(s), 1e-6);
    const span = { t0: t, t1: t + d };
    t += d;
    return span;
  });
}

type Interval = [number, number];

/** Sorted, with overlapping or touching intervals joined (gaps up to `join` are closed too). */
function merged(list: Interval[], join = 0): Interval[] {
  const out: Interval[] = [];
  for (const [a, b] of [...list].filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0])) {
    const last = out.at(-1);
    if (last && a - last[1] <= join) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

const fmt = (t: number) => `${(Math.round(t * 10) / 10).toFixed(1)} s`;

export function applyOps(tl: Timeline, ops: TimelineOp[], notes: string[] = []): ManualEdit {
  // Stable handles so numbers keep meaning "as listed" while shots move around; `origin` is the listed shot a piece
  // came from (0 for added shots), so cuts by time find their footage after splits, trims and moves.
  type Piece = Shot & { ref: number; origin: number };
  let shots: Piece[] = tl.shots.map((s, i) => ({ ...s, ref: i + 1, origin: i + 1 }));
  let texts = tl.graphics.map((g, i) => ({ ...g, ref: i + 1 }));
  const edit: ManualEdit = {};
  const touched = { shots: false, texts: false };
  const spans = shotSpans(tl.shots);
  const listedEnd = spans.at(-1)?.t1 ?? 0;
  const findShot = (ref: number) => {
    const i = shots.findIndex((s) => s.ref === ref);
    if (i === -1) throw new TimelineOpError(`There is no shot ${ref} (the timeline has ${tl.shots.length}).`);
    return i;
  };
  const findText = (ref: number) => {
    const i = texts.findIndex((t) => t.ref === ref);
    if (i === -1) throw new TimelineOpError(`There is no text ${ref}.`);
    return i;
  };
  let nextRef = 10_000;
  const durationOf = (id: string) => tl.sources.find((s) => s.id === id)?.duration ?? 0;
  /** Seconds of footage dropped by the current operation because the piece left was too short to keep, by listed shot. */
  let slivers = new Map<number, number>();
  const sliverNote = () => {
    const total = [...slivers.values()].reduce((a, b) => a + b, 0);
    const shotsHit = [...slivers.keys()].filter((k) => k > 0);
    slivers = new Map();
    return total >= 0.01 ? ` (and ${fmt(total)} more: what was left of shot ${shotsHit.join(", ")} was under ${MIN_SHOT} s, too short to keep)` : "";
  };
  // Graphics the agent placed or changed: each must still show in the render (checked at the end).
  const mine = new Set<number>();

  /**
   * Takes source seconds [a, b] of listed shot `origin` out of every piece that came from it: a cut inside a piece
   * splits it in two (the second half opens on a hard cut). A piece that is cut keeps its speed but loses a speed ramp
   * or an intro freeze, which only fit the whole shot. Pieces shorter than MIN_SHOT are dropped.
   */
  const removeSource = (origin: number, a: number, b: number) => {
    const out: Piece[] = [];
    for (const s of shots) {
      if (s.origin !== origin || b <= s.in + 1e-3 || a >= s.out - 1e-3) {
        out.push(s);
        continue;
      }
      const plain = { ...s, velocity: undefined, intro: undefined };
      const left = a > s.in ? { ...plain, out: a } : null;
      const right = b < s.out ? { ...plain, in: b, transitionIn: left ? ("cut" as const) : s.transitionIn, ref: left ? nextRef++ : s.ref } : null;
      for (const piece of [left, right]) {
        if (!piece) continue;
        if (shotDuration(piece) >= MIN_SHOT) out.push(piece);
        else slivers.set(origin, (slivers.get(origin) ?? 0) + shotDuration(piece));
      }
    }
    shots = out;
    touched.shots = true;
  };

  /** Cuts listed-timeline seconds [start, end]; returns the seconds of footage it found there. */
  const cutTimeline = (start: number, end: number) => {
    let found = 0;
    spans.forEach((sp, k) => {
      const lo = Math.max(start, sp.t0);
      const hi = Math.min(end, sp.t1);
      if (hi - lo < 0.01) return;
      found += hi - lo;
      // The footage on screen there, through the shot's speed, ramp and intro hold (engine/motion.ts).
      const s = tl.shots[k]!;
      const D = sp.t1 - sp.t0;
      removeSource(k + 1, s.in + footageAt(s, D, lo - sp.t0), s.in + footageAt(s, D, hi - sp.t0));
    });
    return found;
  };

  const checkText = (t: { type: string; text?: string; value?: string; items?: string[]; start: number }, label: string) => {
    if (t.type === "number" && !t.value?.trim()) throw new TimelineOpError(`${label}: a number graphic needs a value, e.g. "10K" or "73%".`);
    if (t.type === "list" && !t.items?.some((x) => x.trim())) throw new TimelineOpError(`${label}: a list graphic needs 1 to 5 items.`);
    if (!["number", "list", "progress"].includes(t.type) && !t.text?.trim()) throw new TimelineOpError(`${label}: a ${t.type} graphic needs text.`);
    if (t.start >= listedEnd) throw new TimelineOpError(`${label} must start before the video ends (${fmt(listedEnd)}).`);
  };

  for (const op of ops) {
    slivers = new Map();
    switch (op.op) {
      case "delete_shot":
        shots.splice(findShot(op.shot), 1);
        touched.shots = true;
        break;
      case "move_shot": {
        const [s] = shots.splice(findShot(op.shot), 1);
        shots.splice(Math.min(shots.length, op.to - 1), 0, s!);
        touched.shots = true;
        break;
      }
      case "trim_shot": {
        const s = shots[findShot(op.shot)]!;
        if (op.start !== undefined) s.in = op.start;
        if (op.end !== undefined) s.out = op.end;
        if (shotDuration(s) < MIN_SHOT) throw new TimelineOpError(`Shot ${op.shot} would be shorter than ${MIN_SHOT} s.`);
        touched.shots = true;
        break;
      }
      case "set_shot": {
        const s = shots[findShot(op.shot)]!;
        if (op.effect) s.effect = op.effect;
        if (op.transition) s.transitionIn = op.transition;
        if (op.speed) s.speed = op.speed;
        // A ramped shot can't play its own sound in sync: switching one on switches the other off.
        if (op.ramp && op.sound) throw new TimelineOpError(`Shot ${op.shot} can't have a speed ramp and its own sound at once.`);
        if (op.ramp !== undefined) s.velocity = op.ramp || undefined;
        if (op.ramp) s.keepAudio = false;
        if (op.sound) s.velocity = undefined;
        if (op.fit) s.fit = op.fit === "blur" ? "blur" : undefined;
        if (op.stabilize !== undefined) s.stabilize = op.stabilize || undefined;
        if (op.sound !== undefined) s.keepAudio = op.sound;
        if (op.framing !== undefined) s.cx = op.framing;
        if (op.strength !== undefined) s.strength = op.strength;
        touched.shots = true;
        break;
      }
      case "split_shot": {
        const i = findShot(op.shot);
        const s = shots[i]!;
        // Each half keeps the shot's speed and ramp, so the first half is exactly `at` seconds on screen.
        const cut = s.in + op.at * footageRate(s);
        if (cut <= s.in + 0.2 || cut >= s.out - 0.2) throw new TimelineOpError(`Split point must be inside shot ${op.shot}.`);
        shots.splice(i, 1, { ...s, out: cut }, { ...s, in: cut, transitionIn: "cut", intro: undefined, ref: nextRef++ });
        touched.shots = true;
        break;
      }
      case "add_shot": {
        const max = durationOf(op.clip);
        if (!tl.sources.some((s) => s.id === op.clip)) throw new TimelineOpError(`There is no clip ${op.clip}.`);
        const a = Math.min(op.start, op.end);
        const b = Math.max(op.start, op.end);
        if (b - a < MIN_SHOT) throw new TimelineOpError(`A new shot must be at least ${MIN_SHOT} s long.`);
        if (max && a >= max) throw new TimelineOpError(`Clip ${op.clip} is only ${max.toFixed(1)} s long.`);
        const shot = { assetId: op.clip, in: a, out: max ? Math.min(b, max) : b, speed: 1, cx: 0.5, cy: 0.45, effect: "none" as const, strength: 0.5, transitionIn: "cut" as const, keepAudio: true, ref: nextRef++, origin: 0 };
        const at = op.after === undefined ? shots.length : op.after === 0 ? 0 : findShot(op.after) + 1;
        shots.splice(at, 0, shot);
        touched.shots = true;
        break;
      }
      case "cut_range": {
        const [start, end] = [Math.min(op.start, op.end), Math.max(op.start, op.end)];
        if (end - start < 0.05) throw new TimelineOpError("A range to cut must be at least 0.05 s long.");
        if (!cutTimeline(start, end)) throw new TimelineOpError(`There's no footage between ${fmt(start)} and ${fmt(end)} (the timeline is ${fmt(listedEnd)} long).`);
        notes.push(`cut ${fmt(start)}–${fmt(end)}${sliverNote()}`);
        break;
      }
      case "keep_ranges": {
        const keep = merged(op.ranges.map((r): Interval => [Math.max(0, Math.min(r.start, r.end)), Math.min(listedEnd, Math.max(r.start, r.end))]));
        if (!keep.some(([a, b]) => b - a >= MIN_SHOT)) throw new TimelineOpError(`Those ranges hold no footage (the timeline is ${fmt(listedEnd)} long).`);
        let from = 0;
        let cut = 0;
        for (const [a, b] of [...keep, [listedEnd, listedEnd] as Interval]) {
          if (a - from >= 0.01) cut += cutTimeline(from, a);
          from = Math.max(from, b);
        }
        if (!cut) throw new TimelineOpError("Those ranges already cover the whole timeline: nothing to cut.");
        notes.push(`kept ${keep.map(([a, b]) => `${fmt(a)}–${fmt(b)}`).join(", ")} (cut ${fmt(cut)})${sliverNote()}`);
        break;
      }
      case "tighten": {
        const maxPause = op.max_pause ?? DEFAULT_MAX_PAUSE;
        const fillers = op.fillers ?? true;
        for (const k of op.shots ?? []) if (k > tl.shots.length) throw new TimelineOpError(`There is no shot ${k} (the timeline has ${tl.shots.length}).`);
        const only = op.shots ? new Set(op.shots) : null;
        let pauses = 0;
        let pauseSeconds = 0;
        let fillerCount = 0;
        spans.forEach((sp, k) => {
          const s = tl.shots[k]!;
          // Only shots playing their own sound at a steady speed: a ramp or a freeze has no speech timing to follow.
          if ((only && !only.has(k + 1)) || !s.keepAudio || s.velocity || s.intro) return;
          const words = tl.words.filter((w) => w.assetId === s.assetId && (w.start + w.end) / 2 >= sp.t0 && (w.start + w.end) / 2 < sp.t1);
          if (!words.length) return;
          // Source seconds per second on screen, and where a timeline moment is in the clip.
          const rate = s.speed || 1;
          const toSrc = (t: number) => Math.min(s.out, Math.max(s.in, s.in + (t - sp.t0) * rate));
          const keep = (maxPause / 2) * rate;
          const filler = (w: { text: string }) => fillers && isFillerWord(w.text);
          // Speech is every word but the fillers, so a filler inside a pause counts as part of that pause.
          const speech = merged(words.filter((w) => !filler(w)).map((w): Interval => [toSrc(w.start), toSrc(w.end)]));
          const cuts: Interval[] = [];
          // Every silence longer than max_pause keeps max_pause/2 next to each word, the shot's start and end included
          // (two shots meeting on silences make one pause), so no pause is left longer than max_pause.
          let from = s.in;
          for (let i = 0; speech.length && i <= speech.length; i++) {
            const to = speech[i]?.[0] ?? s.out;
            const a = i === 0 ? s.in : from + keep;
            const b = i === speech.length ? s.out : to - keep;
            if (b - a >= MIN_CUT * rate) {
              cuts.push([a, b]);
              pauses++;
              pauseSeconds += (b - a) / rate;
            }
            if (speech[i]) from = speech[i]![1];
          }
          for (const w of words) {
            if (!filler(w)) continue;
            cuts.push([toSrc(w.start), toSrc(w.end)]);
            fillerCount++;
          }
          // What stays is speech; a piece too short to keep grows into the cut around it rather than vanish.
          let keeps: Interval[] = [];
          let at = s.in;
          for (const [a, b] of merged(cuts)) {
            if (a > at) keeps.push([at, a]);
            at = Math.max(at, b);
          }
          if (at < s.out) keeps.push([at, s.out]);
          keeps = merged(
            keeps.map(([a, b]): Interval => {
              const grow = Math.max(0, (MIN_SHOT + 0.01) * rate - (b - a)) / 2;
              return [Math.max(s.in, a - grow), Math.min(s.out, b + grow)];
            }),
          );
          if (!keeps.length) return;
          at = s.in;
          for (const [a, b] of keeps) {
            if (a - at >= 0.04 * rate) removeSource(k + 1, at, a);
            at = b;
          }
          if (s.out - at >= 0.04 * rate) removeSource(k + 1, at, s.out);
        });
        if (!pauses && !fillerCount) {
          throw new TimelineOpError(`Nothing to tighten: no pause longer than ${maxPause} s${fillers ? " and no filler word" : ""} in shots that play their own sound.`);
        }
        notes.push([pauses ? `${pauses} pause${pauses === 1 ? "" : "s"} shortened (${fmt(pauseSeconds)} cut)` : "", fillerCount ? `${fillerCount} filler word${fillerCount === 1 ? "" : "s"} cut` : ""].filter(Boolean).join(" and ") + sliverNote());
        break;
      }
      case "set_captions":
        edit.captions = { ...edit.captions, ...(op.enabled !== undefined && { enabled: op.enabled }), ...(op.style && { style: op.style }), ...(op.position && { position: op.position }), ...(op.size && { size: op.size }) };
        break;
      case "fix_caption": {
        const w = tl.words[op.word - 1];
        if (!w) throw new TimelineOpError(`There is no caption word ${op.word} (this version has ${tl.words.length}).`);
        edit.captionEdits = [...(edit.captionEdits ?? []), { assetId: w.assetId, start: w.src, text: op.text }];
        break;
      }
      case "add_text": {
        if (texts.length >= MAX_GRAPHICS) throw new TimelineOpError(`A video can have up to ${MAX_GRAPHICS} graphics.`);
        if (op.type === "progress" && texts.some((x) => x.type === "progress")) throw new TimelineOpError("The video already has a progress bar.");
        const t = op.type === "progress" ? { start: 0, end: listedEnd } : { start: op.start, end: Math.max(op.end, op.start + 0.5) };
        checkText({ ...op, ...t }, `New ${op.type}`);
        const ref = nextRef++;
        texts.push({ type: op.type, text: op.text, ...t, value: op.value, items: op.items?.filter((x) => x.trim()), ...(op.variant ? { variant: op.variant } : {}), ref });
        mine.add(ref);
        touched.texts = true;
        break;
      }
      case "edit_text": {
        const t = texts[findText(op.text_index)]!;
        if (op.type !== undefined) t.type = op.type;
        if (op.text !== undefined) t.text = op.text;
        if (op.start !== undefined) t.start = op.start;
        if (op.end !== undefined) t.end = op.end;
        if (op.value !== undefined) t.value = op.value;
        if (op.items !== undefined) t.items = op.items.filter((x) => x.trim());
        if (op.variant !== undefined) t.variant = op.variant;
        if (t.end <= t.start) t.end = t.start + 0.5;
        checkText(t, `Text ${op.text_index}`);
        mine.add(t.ref);
        touched.texts = true;
        break;
      }
      case "remove_text": {
        const [gone] = texts.splice(findText(op.text_index), 1);
        mine.delete(gone!.ref);
        touched.texts = true;
        break;
      }
      case "set_audio":
        if (op.music === false && op.new_track) throw new TimelineOpError("Choose music off or a new track, not both.");
        if (op.music !== undefined || op.music_volume !== undefined || op.new_track) {
          edit.music = { ...edit.music, ...(op.music !== undefined && { enabled: op.music }), ...(op.music_volume !== undefined && { volume: op.music_volume }), ...(op.new_track && { enabled: true, reroll: true }) };
        }
        if (op.clip_volume !== undefined) edit.originalAudioVolume = op.clip_volume;
        if (op.sfx !== undefined) edit.sfx = op.sfx;
        break;
      case "set_finish":
        edit.finish = { ...edit.finish, ...(op.broll !== undefined && { broll: op.broll }), ...(op.emojis !== undefined && { emojis: op.emojis }), ...(op.zooms !== undefined && { zooms: op.zooms }) };
        break;
      case "set_format":
        edit.aspect = op.format;
        break;
    }
  }
  if (touched.shots) {
    if (!shots.length) throw new TimelineOpError("That would delete every shot. Keep at least one.");
    edit.shots = shots.map(({ ref: _r, origin: _o, ...s }) => s);
  }
  // Text times are read on the timeline as it was listed: with shots changed too, text stays on its footage.
  if (touched.texts) {
    const placed = (touched.shots ? followShots(texts, tl.shots, shots) : texts).map((t) => ({ ...t, text: t.text ?? "" }));
    checkShown(placed, edit.shots ? edit.shots.reduce((n, s) => n + shotDuration(s), 0) : tl.duration);
    edit.graphics = placed.map(({ ref: _r, ...t }) => t);
  }
  return edit;

  /**
   * The render keeps graphics readable (engine/derive.ts runs sanitizeGraphics with these rules): the hook owns the
   * opening, and only one graphic of a kind, or one centre graphic, shows at a time. A graphic the agent placed that
   * wouldn't show is refused with the reason, rather than silently left out of the video.
   */
  function checkShown(placed: Array<Graphic & { ref: number }>, duration: number) {
    const rules = tl.graphicRules ?? { talking: false, dense: false };
    // As deriveEdl does: text running past the end slides back to end with the video.
    const fitted = placed.map((g) => (g.end > duration && g.type !== "progress" ? { ...g, start: Math.max(0, duration - Math.max(0.5, g.end - g.start)), end: duration } : g));
    const shown = sanitizeGraphics(fitted, duration, "rich", rules.talking, rules.dense);
    const byRef = new Map(shown.map((g) => [g.ref, g]));
    const name = (ref: number, type: string) => (ref >= 10_000 ? `The new ${type}` : `Text ${ref}`);
    const centre = (t: string) => t === "number" || t === "list" || t === "emphasis" || (rules.talking && t === "callout");
    for (const ref of mine) {
      const g = fitted.find((x) => x.ref === ref);
      if (!g) throw new TimelineOpError(`${name(ref, "graphic")} sits on footage this same request cuts. Place it on footage that stays.`);
      const s = byRef.get(ref);
      if (s) {
        if (g.type !== "progress" && Math.abs(s.start - g.start) > 0.05) notes.push(`${name(ref, g.type).toLowerCase()} starts at ${fmt(s.start)}, after the hook`);
        continue;
      }
      const hook = shown.find((x) => x.type === "hook" && x.start < 1);
      if (hook && g.type !== "hook" && g.type !== "cta" && g.start < hook.end) {
        const after = Math.ceil(hook.end * 10 - 1e-6) / 10;
        throw new TimelineOpError(`${name(ref, g.type)} wouldn't show: the hook owns the opening until ${fmt(hook.end)}. Start it at ${after.toFixed(1)} s or later, or shorten the hook.`);
      }
      const other = shown.find((x) => x.start < g.end && g.start < x.end && (x.type === g.type || (centre(x.type) && centre(g.type))));
      if (other) {
        const kind = other.type === g.type ? `${g.type}` : "centre graphic (number, list or emphasis)";
        throw new TimelineOpError(`${name(ref, g.type)} wouldn't show: it overlaps ${other.ref >= 10_000 ? `the new ${other.type}` : `text ${other.ref} (${other.type})`} at ${fmt(other.start)}–${fmt(other.end)}, and only one ${kind} shows at a time. Move one of them or remove it.`);
      }
      throw new TimelineOpError(`${name(ref, g.type)} wouldn't show: the video already has as many graphics as fit its length. Remove one first.`);
    }
    // An existing graphic that no longer fits (it lost its place, or the video got too short for it).
    for (const g of fitted) if (!mine.has(g.ref) && !byRef.has(g.ref) && g.type !== "progress") notes.push(`text ${g.ref} (${g.type}) no longer fits and won't show`);
  }
}

/** Compact, numbered description of a timeline for an agent. `transcriptTool`: where it finds every word with its time. */
export function describeTimeline(tl: Timeline, transcriptTool = "kivoedit_get_transcript"): string {
  let t = 0;
  const shotLines = tl.shots.map((s, i) => {
    const d = shotDuration(s);
    const line = `${i + 1}. ${t.toFixed(1)}–${(t + d).toFixed(1)}s  clip ${s.assetId} ${s.in.toFixed(2)}→${s.out.toFixed(2)}s${s.speed !== 1 ? ` ×${s.speed}` : ""}${s.velocity ? " speed-ramp" : ""}${s.intro ? ` intro-freeze@${s.intro.at.toFixed(1)}s` : ""}  motion:${s.effect} in:${s.transitionIn}${s.fit === "blur" ? " fit:whole-shot" : ""}${s.stabilize ? " stabilized" : ""}${s.keepAudio ? " sound" : ""}`;
    t += d;
    return line;
  });
  const texts = tl.graphics.map(
    (g, i) =>
      `${i + 1}. ${g.type}${g.variant ? ` (${g.variant})` : ""} ${g.start.toFixed(1)}–${g.end.toFixed(1)}s "${g.text || ""}"${g.value ? ` value ${g.value}` : ""}${g.items?.length ? ` items: ${g.items.join(" / ")}` : ""}`,
  );
  const words = tl.words.slice(0, 400).map((w, i) => `${i + 1}:${w.text}`);
  return [
    `Version ${tl.versionId}: ${tl.duration.toFixed(1)}s, ${tl.width}×${tl.height}`,
    `Clips: ${tl.sources.map((s) => `${s.id}=${s.name}${s.duration ? ` (${s.duration.toFixed(1)}s)` : ""}`).join(", ")}`,
    `Shots (timeline time, then source clip and range):\n${shotLines.join("\n")}`,
    `Graphics (text_index, type, timeline time): ${texts.length ? `\n${texts.join("\n")}` : "none"}`,
    `Captions: ${tl.captions.enabled ? `on, style ${tl.captions.style}, ${tl.captions.position}, size ${tl.captions.size}` : "off"}`,
    tl.words.length ? `Caption words (number:text${tl.words.length > 400 ? ", first 400; ${transcriptTool} has them all with times" : ""}): ${words.join(" ")}` : "No caption words (no speech recognised in this version).",
    `Audio: music ${tl.music ? `on (${Math.round(tl.music.volume * 100)}%)` : "off"}, clip sound ${Math.round(tl.originalAudioVolume * 100)}%, sound effects ${tl.sfx ? "on" : "off"}`,
    `Finishing: B-roll ${tl.finish.broll ? `on (${tl.finish.brollCount} cutaway${tl.finish.brollCount === 1 ? "" : "s"})` : "off"}, emojis ${tl.finish.emojis ? `on (${tl.finish.emojiCount})` : "off"}, auto zooms ${tl.finish.zooms ? `on (${tl.finish.zoomCount})` : "off"}`,
  ].join("\n");
}
