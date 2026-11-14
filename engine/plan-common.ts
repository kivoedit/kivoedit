import type { VibePreset } from "./presets";
import type { Asset, ClipAnalysis, EditOptions, Effect, Graphic, Segment, Shot, Transition, Word } from "./types";
import { clamp, overlap, weightedPick } from "./util";

export interface PlanContext {
  assets: Asset[];
  analyses: ClipAnalysis[];
  options: EditOptions;
  preset: VibePreset;
  /** Beat times on the output timeline, or null when there is no music track. */
  beats: number[] | null;
  beatInterval: number | null;
  random: () => number;
}

export interface Candidate {
  seg: Segment;
  score: number;
  assetIndex: number;
}

export interface DraftPlan {
  shots: Shot[];
  texts: Array<{ text: string; start: number; end: number }>;
  title: string;
  graphics?: Graphic[];
  /** Shots were built word-by-word for a talking-head edit (keep them exactly). */
  jumpCut?: boolean;
}

/** Subject position at a time in a clip (from the analysis), for reframing. */
export function subjectAt(ctx: PlanContext, assetId: string, t: number): { cx: number; cy: number } {
  const seg = ctx.analyses.find((a) => a.assetId === assetId)?.segments.find((s) => t >= s.start && t <= s.end);
  return { cx: seg?.subjectX ?? 0.5, cy: seg?.subjectY ?? 0.45 };
}

export function wordsFor(ctx: PlanContext, assetId: string): Word[] {
  return ctx.analyses.find((a) => a.assetId === assetId)?.words ?? [];
}

/** All usable moments, scored. Low-quality and user-excluded footage is removed here. */
export function candidates(ctx: PlanContext): Candidate[] {
  const out: Candidate[] = [];
  ctx.analyses.forEach((analysis) => {
    const assetIndex = ctx.assets.findIndex((a) => a.id === analysis.assetId);
    for (const seg of analysis.segments) {
      const len = seg.end - seg.start;
      if (len < 0.4 || seg.quality < 0.25) continue;
      const excluded = ctx.options.exclude.some(
        (x) => x.assetId === seg.assetId && overlap(x.start, x.end, seg.start, seg.end) > 0.5 * len,
      );
      if (excluded) continue;
      const jitter = (ctx.random() - 0.5) * 0.08;
      out.push({ seg, assetIndex, score: 0.65 * seg.interest + 0.35 * seg.quality + jitter });
    }
  });
  return out;
}

/** Desired shot length for this vibe: whole beats when there is music, else a range in seconds. */
export function desiredLength(ctx: PlanContext): number {
  const { preset } = ctx;
  if (ctx.beatInterval) {
    const beats = preset.shotBeats[Math.floor(ctx.random() * preset.shotBeats.length)] ?? 2;
    let len = beats * ctx.beatInterval;
    while (len < 0.45) len *= 2;
    return Math.min(len, 6);
  }
  const [lo, hi] = preset.shotSeconds;
  return lo + ctx.random() * (hi - lo);
}

const MAX_SPEECH_SHOT = 8;
const endsSentence = (w: Word) => /[.!?]$/.test(w.text);

/**
 * Expand the words touching a moment to whole sentences (sentence = ends with . ! ? or a pause > 0.6 s),
 * even past the moment's edges, so a speech shot never starts or ends mid-sentence.
 */
function sentenceWindow(words: Word[], seg: Segment, assetDuration: number): [number, number] | null {
  let first = words.findIndex((w) => w.end > seg.start && w.start < seg.end);
  if (first === -1) return null;
  let last = first;
  while (last + 1 < words.length && words[last + 1]!.start < seg.end) last++;
  while (first > 0 && !endsSentence(words[first - 1]!) && words[first]!.start - words[first - 1]!.end <= 0.6) first--;
  while (last + 1 < words.length && !endsSentence(words[last]!) && words[last + 1]!.start - words[last]!.end <= 0.6) last++;
  // Too long: keep whole sentences from the start that fit in MAX_SPEECH_SHOT.
  const a = words[first]!.start;
  if (words[last]!.end - a > MAX_SPEECH_SHOT) {
    let cut = -1;
    for (let i = first; i <= last && words[i]!.end - a <= MAX_SPEECH_SHOT; i++) if (endsSentence(words[i]!)) cut = i;
    last = cut !== -1 ? cut : Math.max(first, first + words.slice(first, last + 1).findLastIndex((w) => w.end - a <= MAX_SPEECH_SHOT));
  }
  return [Math.max(0, a - 0.15), Math.min(assetDuration, words[last]!.end + 0.2)];
}

/** Pick the [in, out] window inside a moment. Speech is kept as whole sentences (up to 8 s). */
export function windowFor(ctx: PlanContext, seg: Segment, len: number): [number, number] {
  if (ctx.preset.keepSpeech && seg.hasSpeech) {
    const asset = ctx.assets.find((a) => a.id === seg.assetId);
    const win = asset ? sentenceWindow(wordsFor(ctx, seg.assetId), seg, asset.duration) : null;
    if (win && win[1] - win[0] >= 0.4) return win;
  }
  const segLen = seg.end - seg.start;
  if (segLen <= len) return [seg.start, seg.end];
  const center = clamp(seg.bestMoment, seg.start + len / 2, seg.end - len / 2);
  return [center - len / 2, center + len / 2];
}

const LEVEL_STRENGTH = { minimal: 0.3, medium: 0.6, max: 0.9 } as const;

export function shotFromSegment(ctx: PlanContext, seg: Segment, a: number, b: number, prev: Shot | undefined): Shot {
  const level = ctx.options.animation;
  let effect = weightedPick<Effect>(ctx.preset.effects[level], ctx.random, "none");
  if (prev && effect !== "none" && effect === prev.effect) effect = weightedPick<Effect>(ctx.preset.effects[level], ctx.random, "none");
  const transitionIn = prev ? weightedPick<Transition>(ctx.preset.transitions[level], ctx.random, "cut") : "cut";
  return {
    assetId: seg.assetId,
    in: a,
    out: b,
    speed: 1,
    cx: seg.subjectX,
    cy: seg.subjectY,
    effect,
    strength: clamp(LEVEL_STRENGTH[level] + (ctx.random() - 0.5) * 0.2, 0, 1),
    transitionIn,
    keepAudio: keepAudioFor(ctx, seg),
  };
}

export function keepAudioFor(ctx: PlanContext, seg: Pick<Segment, "hasSpeech">): boolean {
  if (ctx.options.music !== "auto") return true;
  return ctx.preset.keepSpeech && seg.hasSpeech;
}
