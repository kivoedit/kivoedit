import { timelineWords } from "./captions";
import { planFinish, retimeBroll, wantsBroll } from "./finish";
import { sanitizeGraphics } from "./graphics";
import { clamp, round3 } from "./num";
import { followShots } from "./timeline";
import { footageRate, shotDuration, type CaptionEdit, type ClipAnalysis, type EDL, type EditOptions, type Graphic, type ManualEdit, type MusicChoice, type Shot } from "./types";

/**
 * A hand edit applied to a version: the new EDL, exactly as the timeline editor arranged it, clamped to what can be
 * rendered. The server renders the result (engine/pipeline.ts: runManualEdit); the editor's preview plays the very same
 * result in the browser while you edit, so what you see is what the export will be. Pure: no Node imports, no AI.
 *
 * Two steps, because the server has to transcribe the clips whose sound the new cut keeps between them:
 *   deriveCut  the options, the music and the shot list
 *   deriveEdl  text, captions and the finishing layer (zooms, emojis, key words, B-roll timing) on that cut
 */

/** Output size in pixels for an aspect and resolution. */
export function outputSize(aspect: EditOptions["aspect"], resolution: EditOptions["resolution"]) {
  const short = resolution === "720p" ? 720 : 1080;
  const long = Math.round((short * 16) / 9 / 2) * 2;
  if (aspect === "1:1") return { width: short, height: short };
  if (aspect === "16:9") return { width: long, height: short };
  return { width: short, height: long };
}

/** What deriving needs to know about each source clip. */
export interface SourceInfo {
  id: string;
  duration: number;
  hasAudio: boolean;
}

/** A track the server picked for "new music" or for music turned back on (engine/pipeline.ts: chooseMusic). */
export interface PickedMusic {
  music: MusicChoice;
  beats: number[];
  /** The vibe's level for the clips' own sound under music. */
  originalAudioVolume: number;
}

/** Corrections typed into the captions, merged by where each word was spoken (the newest wins). */
export function mergeCaptionEdits(base: CaptionEdit[], next: CaptionEdit[]): CaptionEdit[] {
  const key = (e: CaptionEdit) => `${e.assetId}@${Math.round(e.start * 100)}`;
  const map = new Map(base.map((e) => [key(e), e]));
  for (const e of next) map.set(key(e), { ...e, text: e.text.trim().slice(0, 60) });
  return [...map.values()].slice(-3000);
}

/** The options an edit leaves the version with (captions, corrections, format, switches). Music is settled in deriveCut. */
export function editOptions(options: EditOptions, edit: ManualEdit): EditOptions {
  let o = options;
  if (edit.captions) o = { ...o, captions: { ...o.captions, ...edit.captions }, captionsAuto: edit.captions.style ? false : o.captionsAuto };
  if (edit.captionEdits?.length) o = { ...o, captionEdits: mergeCaptionEdits(o.captionEdits, edit.captionEdits) };
  if (edit.aspect) o = { ...o, aspect: edit.aspect };
  if (edit.sfx !== undefined) o = { ...o, sfx: edit.sfx };
  if (edit.finish) o = { ...o, ...edit.finish };
  return o;
}

/**
 * Two hand edits as one (`b` made on the result of `a`), so changes made while another rendered go to the server as one
 * render. Null when one edit can't say both: each changes the music beyond its volume (two new tracks, music off then on).
 */
export function composeEdits(a: ManualEdit, b: ManualEdit): ManualEdit | null {
  const volumeOnly = (m: ManualEdit["music"]) => !m || Object.keys(m).every((k) => k === "volume");
  if (!volumeOnly(a.music) && !volumeOnly(b.music) && b.music?.enabled !== false) return null;
  const pick = <K extends keyof ManualEdit>(k: K): ManualEdit[K] => (b[k] !== undefined ? b[k] : a[k]);
  const out: ManualEdit = {
    shots: pick("shots"),
    graphics: pick("graphics"),
    captions: a.captions || b.captions ? { ...a.captions, ...b.captions } : undefined,
    captionEdits: a.captionEdits || b.captionEdits ? mergeCaptionEdits(a.captionEdits ?? [], b.captionEdits ?? []) : undefined,
    music: b.music?.enabled === false ? b.music : a.music || b.music ? { ...a.music, ...b.music } : undefined,
    originalAudioVolume: pick("originalAudioVolume"),
    sfx: pick("sfx"),
    finish: a.finish || b.finish ? { ...a.finish, ...b.finish } : undefined,
    aspect: pick("aspect"),
    summary: [a.summary, b.summary].filter(Boolean).join(" · ").slice(0, 200) || undefined,
  };
  for (const k of Object.keys(out) as Array<keyof ManualEdit>) if (out[k] === undefined) delete out[k];
  return out;
}

/** Whether the edit needs a track the version doesn't have: "reroll" (new music) or "add" (music turned back on). */
export function musicWanted(previous: Pick<EDL, "music">, edit: ManualEdit): "reroll" | "add" | null {
  if (edit.music?.enabled === false) return null;
  if (edit.music?.reroll) return "reroll";
  if (edit.music?.enabled && !previous.music) return "add";
  return null;
}

export interface Cut {
  options: EditOptions;
  music: EDL["music"];
  beats: number[] | undefined;
  originalAudioVolume: number;
  shots: Shot[];
  /** Seconds on screen. */
  duration: number;
  /** The edit wanted a track and none was given (the preview plays on without it; the server reports no library). */
  musicMissing: boolean;
  /** The text moved with the cut (a new track's beats moved the cuts: cutOnBeats). Unset: as the edit or version has it. */
  graphics?: Graphic[];
}

/** Shortest shot a beat move may leave (seconds). */
const MIN_BEAT_SHOT = 0.3;

/**
 * A cut made on the old track's beats, moved onto a new track's, so "new music" keeps the edit on the beat without
 * making a new cut. The shots, their order and where their footage starts stay. Each shot becomes the whole number of
 * new beats nearest to its length, so the rhythm stays (two-beat shots stay two-beat shots); when the tempos differ so
 * much that this would change the video's length by more than 12%, each cut goes to the beat nearest to where it was
 * instead. A shot the clip can't stretch to stays as long as it can be. `warp` maps a moment of the old cut to the same
 * moment of the new one, for the text. Null when the old cut wasn't on its beats (a talking edit, a timeline arranged
 * by hand): there's no rhythm to keep.
 */
export function cutOnBeats(
  shots: Shot[],
  oldBeats: number[],
  newBeats: number[],
  sourceDuration: (assetId: string) => number,
): { shots: Shot[]; warp: (t: number) => number } | null {
  if (shots.length < 3 || !oldBeats.length || newBeats.length < 2) return null;
  const lens = shots.map((s) => shotDuration(s));
  const ends: number[] = [];
  lens.reduce((t, d) => (ends.push(t + d), t + d), 0);
  const cuts = ends.slice(0, -1);
  const near = (beats: number[], x: number) => beats.reduce((m, b) => Math.min(m, Math.abs(b - x)), Infinity);
  if (cuts.filter((c) => near(oldBeats, c) <= 0.06).length < cuts.length * 0.6) return null;

  const place = (want: (i: number, at: number) => number) => {
    const out: Shot[] = [];
    const starts: number[] = [];
    let at = 0;
    shots.forEach((s, i) => {
      // The Character intro's hold has to fit in the opening shot.
      const min = Math.max(MIN_BEAT_SHOT, s.intro ? s.intro.at + s.intro.hold + 0.2 : 0);
      const goal = want(i, at);
      let best: number | null = null;
      for (const b of newBeats) if (b >= at + min - 1e-6 && (best === null || Math.abs(b - goal) < Math.abs(best - goal))) best = b;
      // Past the track's last beat (or the end of the video, which needn't land on one): as long as it was.
      const len = best !== null && Math.abs(best - goal) < 0.75 * (newBeats[1]! - newBeats[0]!) ? best - at : Math.max(min, goal - at);
      const next = { ...s };
      if (Math.abs(len - lens[i]!) > 0.004) {
        const src = sourceDuration(s.assetId);
        const span = Math.min(len * footageRate(s), src);
        next.in = round3(Math.max(0, Math.min(s.in, src - span)));
        next.out = round3(Math.min(src, next.in + span));
      }
      starts.push(at);
      out.push(next);
      at += shotDuration(next);
    });
    return { out, starts, total: at };
  };
  const total = ends[ends.length - 1]!;
  let r = place((i, at) => at + lens[i]!);
  if (Math.abs(r.total - total) > 0.12 * total) r = place((i) => ends[i]!);
  const { out, starts } = r;
  const oldStarts = ends.map((e, i) => e - lens[i]!);
  const warp = (t: number) => {
    let k = 0;
    while (k + 1 < shots.length && oldStarts[k + 1]! <= t) k++;
    const scale = shotDuration(out[k]!) / Math.max(1e-6, lens[k]!);
    return round3(starts[k]! + Math.max(0, t - oldStarts[k]!) * scale);
  };
  return { shots: out, warp };
}

/**
 * Options, music and shots for a hand edit. `picked`: the track the server chose when musicWanted() asked for one
 * (null: the library had none; undefined: not chosen here, as in the browser, so the music stays as it was).
 * Throws when no clip is left.
 */
export function deriveCut(previous: EDL, options: EditOptions, edit: ManualEdit, sources: SourceInfo[], picked?: PickedMusic | null): Cut {
  let o = editOptions(options, edit);
  const byId = new Map(sources.map((s) => [s.id, s]));

  // Music first, because turning it off brings back the sound of every clip. The beat grid (flashes, shakes, pulses,
  // the drop) belongs to the track: a new track brings its own.
  let music = previous.music;
  let beats = previous.beats;
  let originalAudioVolume = previous.originalAudioVolume;
  let musicMissing = false;
  const wanted = musicWanted(previous, edit);
  if (edit.music?.enabled === false && music) {
    music = null;
    beats = undefined;
    originalAudioVolume = 1;
    o = { ...o, music: "original" };
  } else if (wanted) {
    if (wanted === "reroll") o = { ...o, musicSeed: o.musicSeed + 1 };
    if (picked) {
      music = { ...picked.music, volume: music?.volume ?? picked.music.volume };
      beats = picked.beats;
      o = { ...o, music: "auto" };
      originalAudioVolume = picked.originalAudioVolume;
    } else musicMissing = true;
  }
  if (music && edit.music?.volume !== undefined) music = { ...music, volume: edit.music.volume };
  if (edit.originalAudioVolume !== undefined) originalAudioVolume = edit.originalAudioVolume;

  // Shots exactly as arranged, clamped to the source clips.
  const shots: Shot[] = [];
  for (const raw of edit.shots ?? previous.shots) {
    const src = byId.get(raw.assetId);
    if (!src) continue;
    const s: Shot = { ...raw, speed: clamp(raw.speed || 1, 0.5, 2) };
    s.in = round3(clamp(Math.min(raw.in, raw.out), 0, src.duration));
    s.out = round3(clamp(Math.max(raw.in, raw.out), 0, src.duration));
    if (shotDuration(s) < 0.2) continue;
    // No music any more: every clip plays its own sound (unless this edit set sound per shot).
    if (!music && !edit.shots) s.keepAudio = true;
    if (!src.hasAudio) s.keepAudio = false;
    // A speed ramp can't carry the clip's sound in sync: ramped shots are silent (music or not).
    if (s.velocity) s.keepAudio = false;
    shots.push(s);
  }
  if (!shots.length) throw new Error("The timeline has no clips left. Add at least one clip.");
  // A new format crops along another axis or by another amount: the speaker is followed again for it when it renders.
  if (o.aspect !== options.aspect) for (const s of shots) delete s.track;
  // A new track for a cut made on the beat: the cuts move onto the new track's beats, and the text with them.
  let graphics: Graphic[] | undefined;
  if (wanted === "reroll" && picked && beats?.length && previous.beats?.length && !edit.shots && !previous.talking) {
    const moved = cutOnBeats(shots, previous.beats, beats, (id) => byId.get(id)?.duration ?? 0);
    if (moved) {
      shots.splice(0, shots.length, ...moved.shots);
      if (!edit.graphics && previous.graphics?.length) {
        graphics = previous.graphics.map((g) => {
          if (g.type === "progress") return g;
          const start = moved.warp(g.start);
          return { ...g, start, end: round3(start + (g.end - g.start)) };
        });
      }
    }
  }
  shots[0]!.transitionIn = "cut";
  // The Character intro freezes the opening shot only: a shot moved away from the start plays normally.
  for (const s of shots.slice(1)) delete s.intro;
  const duration = round3(shots.reduce((sum, s) => sum + shotDuration(s), 0));
  return { options: o, music, beats, originalAudioVolume, shots, duration, musicMissing, graphics };
}

/** The clips whose sound the cut plays (the server transcribes these when captions need them). */
export const heardSources = (cut: Pick<Cut, "shots">, sources: SourceInfo[]) => sources.filter((a) => a.hasAudio && cut.shots.some((s) => s.assetId === a.id && s.keepAudio));

/**
 * The finished EDL on a cut: text slid to fit, captions from the words spoken in each clip, and the finishing layer.
 * B-roll keeps the footage it has and follows its words; turning B-roll on searches again on the server
 * (engine/enhance.ts), after this. `emojis`: whether emoji images are available.
 */
export function deriveEdl(
  previous: EDL,
  cut: Cut,
  edit: ManualEdit,
  o: { sources: NonNullable<EDL["sources"]>; analyses: Array<Pick<ClipAnalysis, "assetId" | "words">>; emojis: boolean },
): EDL {
  const { options, duration } = cut;
  const size = outputSize(options.aspect, options.resolution);
  // Shots trimmed, moved or deleted: the text stays on its footage (a callout keeps its words; text on footage that was
  // cut goes with it). Text that now runs past the end slides back to end with the video instead of vanishing.
  const carried = edit.graphics ?? cut.graphics ?? (edit.shots ? followShots(previous.graphics ?? [], previous.shots, cut.shots) : previous.graphics) ?? [];
  const fitted = carried.map((g) => {
    const len = Math.max(0.5, g.end - g.start);
    return g.end > duration && g.type !== "progress" ? { ...g, start: Math.max(0, duration - len), end: duration } : g;
  });
  // A designed look's beats come one every couple of seconds (finalize.ts sizes them the same way).
  const dense = options.design !== "none" && options.graphics !== "off";
  const graphics = sanitizeGraphics(fitted, duration, "rich", previous.talking ?? false, dense);
  const edl: EDL = {
    ...previous,
    ...size,
    duration,
    shots: cut.shots,
    graphics,
    sfx: options.sfx,
    music: cut.music,
    beats: cut.music && cut.beats ? cut.beats.filter((b) => b <= duration + 0.01) : undefined,
    originalAudioVolume: cut.originalAudioVolume,
    captions: options.captions,
    watermark: options.watermark,
    sources: o.sources,
    strip: undefined,
    manual: true,
  };
  edl.words = timelineWords(edl, o.analyses, options.captionEdits);
  // Zooms, emojis and key words follow the new cut; B-roll keeps its footage and follows its words (no new searches).
  if (edl.talking) {
    const words = edl.words ?? [];
    const broll = words.length >= 6 && wantsBroll(edl, options) ? retimeBroll((previous.broll ?? []).filter((b) => b.file), words) : [];
    planFinish(edl, options, broll, { emojis: o.emojis });
  }
  return edl;
}
