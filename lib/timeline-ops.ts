import { z } from "zod";
import { CAPTION_POSITIONS, CAPTION_STYLE_IDS, EFFECTS, GRAPHIC_TYPES, TRANSITIONS, footageRate, shotDuration, type ManualEdit } from "@/engine/types";
import { followShots } from "@/engine/timeline";
import { HttpError } from "./api";
import type { EditableTimeline } from "./projects";

/**
 * Precise timeline operations for agents (MCP) — the same hand edits the timeline editor makes. Shots, text and
 * caption words are numbered from 1 as kivoedit_get_timeline lists them; all numbers refer to the timeline *before*
 * the operations run, and operations apply in order. The result is one hand edit: rendered exactly, no AI, free.
 */
const n = z.number().int().min(1);
const sec = z.number().min(0).max(4 * 3600);

export const TimelineOpSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("delete_shot"), shot: n }),
  z.object({ op: z.literal("move_shot"), shot: n, to: n }),
  z.object({ op: z.literal("trim_shot"), shot: n, start: sec.optional(), end: sec.optional() }),
  z.object({ op: z.literal("set_shot"), shot: n, fit: z.enum(["crop", "blur"]).optional(), stabilize: z.boolean().optional(), effect: z.enum(EFFECTS).optional(), transition: z.enum(TRANSITIONS).optional(), speed: z.number().min(0.5).max(2).optional(), ramp: z.boolean().optional(), sound: z.boolean().optional(), framing: z.number().min(0).max(1).optional() }),
  z.object({ op: z.literal("split_shot"), shot: n, at: z.number().min(0.2) }),
  z.object({ op: z.literal("add_shot"), clip: z.string().regex(/^a\d{1,3}$/), start: sec, end: sec, after: z.number().int().min(0).optional() }),
  z.object({ op: z.literal("set_captions"), enabled: z.boolean().optional(), style: z.enum(CAPTION_STYLE_IDS).optional(), position: z.enum(CAPTION_POSITIONS).optional(), size: z.number().min(0.6).max(1.6).optional() }),
  z.object({ op: z.literal("fix_caption"), word: n, text: z.string().max(60) }),
  z.object({ op: z.literal("add_text"), type: z.enum(GRAPHIC_TYPES), text: z.string().max(80).default(""), start: sec, end: sec, value: z.string().max(16).optional(), items: z.array(z.string().max(42)).max(5).optional() }),
  z.object({ op: z.literal("edit_text"), text_index: n, text: z.string().max(80).optional(), start: sec.optional(), end: sec.optional() }),
  z.object({ op: z.literal("remove_text"), text_index: n }),
  z.object({ op: z.literal("set_audio"), music: z.boolean().optional(), music_volume: z.number().min(0).max(1.5).optional(), clip_volume: z.number().min(0).max(2).optional(), sfx: z.boolean().optional() }),
  z.object({ op: z.literal("set_finish"), broll: z.boolean().optional(), emojis: z.boolean().optional(), zooms: z.boolean().optional() }),
]);
export type TimelineOp = z.infer<typeof TimelineOpSchema>;
export const TimelineOpsSchema = z.array(TimelineOpSchema).min(1, "Give at least one operation.").max(100);

export function applyOps(tl: EditableTimeline, ops: TimelineOp[]): ManualEdit {
  // Stable handles so numbers keep meaning "as listed" while shots move around.
  let shots = tl.shots.map((s, i) => ({ ...s, ref: i + 1 }));
  let texts = tl.graphics.map((g, i) => ({ ...g, ref: i + 1 }));
  const edit: ManualEdit = {};
  const touched = { shots: false, texts: false };
  const findShot = (ref: number) => {
    const i = shots.findIndex((s) => s.ref === ref);
    if (i === -1) throw new HttpError(400, `There is no shot ${ref} (the timeline has ${tl.shots.length}).`);
    return i;
  };
  const findText = (ref: number) => {
    const i = texts.findIndex((t) => t.ref === ref);
    if (i === -1) throw new HttpError(400, `There is no text ${ref}.`);
    return i;
  };
  let nextRef = 10_000;
  const durationOf = (id: string) => tl.sources.find((s) => s.id === id)?.duration ?? 0;

  for (const op of ops) {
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
        if (shotDuration(s) < 0.2) throw new HttpError(400, `Shot ${op.shot} would be shorter than 0.2 s.`);
        touched.shots = true;
        break;
      }
      case "set_shot": {
        const s = shots[findShot(op.shot)]!;
        if (op.effect) s.effect = op.effect;
        if (op.transition) s.transitionIn = op.transition;
        if (op.speed) s.speed = op.speed;
        // A ramped shot can't play its own sound in sync: switching one on switches the other off.
        if (op.ramp && op.sound) throw new HttpError(400, `Shot ${op.shot} can't have a speed ramp and its own sound at once.`);
        if (op.ramp !== undefined) s.velocity = op.ramp || undefined;
        if (op.ramp) s.keepAudio = false;
        if (op.sound) s.velocity = undefined;
        if (op.fit) s.fit = op.fit === "blur" ? "blur" : undefined;
        if (op.stabilize !== undefined) s.stabilize = op.stabilize || undefined;
        if (op.sound !== undefined) s.keepAudio = op.sound;
        if (op.framing !== undefined) s.cx = op.framing;
        touched.shots = true;
        break;
      }
      case "split_shot": {
        const i = findShot(op.shot);
        const s = shots[i]!;
        // Each half keeps the shot's speed and ramp, so the first half is exactly `at` seconds on screen.
        const cut = s.in + op.at * footageRate(s);
        if (cut <= s.in + 0.2 || cut >= s.out - 0.2) throw new HttpError(400, `Split point must be inside shot ${op.shot}.`);
        shots.splice(i, 1, { ...s, out: cut }, { ...s, in: cut, transitionIn: "cut", intro: undefined, ref: nextRef++ });
        touched.shots = true;
        break;
      }
      case "add_shot": {
        const max = durationOf(op.clip);
        if (!tl.sources.some((s) => s.id === op.clip)) throw new HttpError(400, `There is no clip ${op.clip}.`);
        const a = Math.min(op.start, op.end);
        const b = Math.max(op.start, op.end);
        if (b - a < 0.2) throw new HttpError(400, "A new shot must be at least 0.2 s long.");
        if (max && a >= max) throw new HttpError(400, `Clip ${op.clip} is only ${max.toFixed(1)} s long.`);
        const shot = { assetId: op.clip, in: a, out: max ? Math.min(b, max) : b, speed: 1, cx: 0.5, cy: 0.45, effect: "none" as const, strength: 0.5, transitionIn: "cut" as const, keepAudio: true, ref: nextRef++ };
        const at = op.after === undefined ? shots.length : op.after === 0 ? 0 : findShot(op.after) + 1;
        shots.splice(at, 0, shot);
        touched.shots = true;
        break;
      }
      case "set_captions":
        edit.captions = { ...edit.captions, ...(op.enabled !== undefined && { enabled: op.enabled }), ...(op.style && { style: op.style }), ...(op.position && { position: op.position }), ...(op.size && { size: op.size }) };
        break;
      case "fix_caption": {
        const w = tl.words[op.word - 1];
        if (!w) throw new HttpError(400, `There is no caption word ${op.word} (this version has ${tl.words.length}).`);
        edit.captionEdits = [...(edit.captionEdits ?? []), { assetId: w.assetId, start: w.src, text: op.text }];
        break;
      }
      case "add_text":
        texts.push({ type: op.type, text: op.text, start: op.start, end: Math.max(op.end, op.start + 0.5), value: op.value, items: op.items, ref: nextRef++ });
        touched.texts = true;
        break;
      case "edit_text": {
        const t = texts[findText(op.text_index)]!;
        if (op.text !== undefined) t.text = op.text;
        if (op.start !== undefined) t.start = op.start;
        if (op.end !== undefined) t.end = op.end;
        touched.texts = true;
        break;
      }
      case "remove_text":
        texts.splice(findText(op.text_index), 1);
        touched.texts = true;
        break;
      case "set_audio":
        if (op.music !== undefined || op.music_volume !== undefined) edit.music = { ...edit.music, ...(op.music !== undefined && { enabled: op.music }), ...(op.music_volume !== undefined && { volume: op.music_volume }) };
        if (op.clip_volume !== undefined) edit.originalAudioVolume = op.clip_volume;
        if (op.sfx !== undefined) edit.sfx = op.sfx;
        break;
      case "set_finish":
        edit.finish = { ...edit.finish, ...(op.broll !== undefined && { broll: op.broll }), ...(op.emojis !== undefined && { emojis: op.emojis }), ...(op.zooms !== undefined && { zooms: op.zooms }) };
        break;
    }
  }
  if (touched.shots) {
    if (!shots.length) throw new HttpError(400, "That would delete every shot. Keep at least one.");
    edit.shots = shots.map(({ ref: _r, ...s }) => s);
  }
  // Text times are read on the timeline as it was listed: with shots changed too, text stays on its footage.
  if (touched.texts) edit.graphics = (touched.shots ? followShots(texts, tl.shots, shots) : texts).map(({ ref: _r, ...t }) => ({ ...t, text: t.text ?? "" }));
  shots = [];
  texts = [];
  return edit;
}

/** Compact, numbered description of a timeline for an agent. */
export function describeTimeline(tl: EditableTimeline): string {
  let t = 0;
  const shotLines = tl.shots.map((s, i) => {
    const d = shotDuration(s);
    const line = `${i + 1}. ${t.toFixed(1)}–${(t + d).toFixed(1)}s  clip ${s.assetId} ${s.in.toFixed(2)}→${s.out.toFixed(2)}s${s.speed !== 1 ? ` ×${s.speed}` : ""}${s.velocity ? " speed-ramp" : ""}${s.intro ? ` intro-freeze@${s.intro.at.toFixed(1)}s` : ""}  motion:${s.effect} in:${s.transitionIn}${s.fit === "blur" ? " fit:whole-shot" : ""}${s.stabilize ? " stabilized" : ""}${s.keepAudio ? " sound" : ""}`;
    t += d;
    return line;
  });
  const texts = tl.graphics.map((g, i) => `${i + 1}. ${g.type} ${g.start.toFixed(1)}–${g.end.toFixed(1)}s "${g.text || g.value || ""}"`);
  const words = tl.words.slice(0, 400).map((w, i) => `${i + 1}:${w.text}`);
  return [
    `Version ${tl.versionId}: ${tl.duration.toFixed(1)}s, ${tl.width}×${tl.height}`,
    `Clips: ${tl.sources.map((s) => `${s.id}=${s.name}${s.duration ? ` (${s.duration.toFixed(1)}s)` : ""}`).join(", ")}`,
    `Shots (timeline time, then source clip and range):\n${shotLines.join("\n")}`,
    `Text: ${texts.length ? `\n${texts.join("\n")}` : "none"}`,
    `Captions: ${tl.captions.enabled ? `on, style ${tl.captions.style}, ${tl.captions.position}, size ${tl.captions.size}` : "off"}`,
    tl.words.length ? `Caption words (number:text${tl.words.length > 400 ? ", first 400" : ""}): ${words.join(" ")}` : "No caption words (no speech recognised in this version).",
    `Audio: music ${tl.music ? `on (${Math.round(tl.music.volume * 100)}%)` : "off"}, clip sound ${Math.round(tl.originalAudioVolume * 100)}%, sound effects ${tl.sfx ? "on" : "off"}`,
    `Finishing: B-roll ${tl.finish.broll ? `on (${tl.finish.brollCount} cutaway${tl.finish.brollCount === 1 ? "" : "s"})` : "off"}, emojis ${tl.finish.emojis ? `on (${tl.finish.emojiCount})` : "off"}, auto zooms ${tl.finish.zooms ? `on (${tl.finish.zoomCount})` : "off"}`,
  ].join("\n");
}
