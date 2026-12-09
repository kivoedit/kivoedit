import { shotBeatsFor, type VibePreset } from "./presets";
import type { Asset, ClipAnalysis, EDL, EditOptions, Effect, Graphic, Segment, Shot, Transition, Word, Broll, SoundCue } from "./types";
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
  /** B-roll moments the planner chose (anchored to words; footage is found after finalising). */
  broll?: Broll[];
  /** Extra sound cues the planner asked for. */
  sounds?: SoundCue[];
  /** Key words and emoji moments the AI picked from the transcript (EDL.picks). */
  picks?: EDL["picks"];
}

/** Subject position at a time in a clip (from the analysis), for reframing. */
export function subjectAt(ctx: PlanContext, assetId: string, t: number): { cx: number; cy: number } {
  const seg = ctx.analyses.find((a) => a.assetId === assetId)?.segments.find((s) => t >= s.start && t <= s.end);
  return { cx: seg?.subjectX ?? 0.5, cy: seg?.subjectY ?? 0.45 };
}

export function wordsFor(ctx: PlanContext, assetId: string): Word[] {
  return ctx.analyses.find((a) => a.assetId === assetId)?.words ?? [];
}

/**
 * Where someone is talking in a clip: transcript words when there are any, else phrases found from the audio
 * (text ""), so talking footage is cut at pauses even without speech recognition.
 */
export function speechSpans(ctx: PlanContext, assetId: string): Word[] {
  const a = ctx.analyses.find((x) => x.assetId === assetId);
  if (!a) return [];
  if (a.words.length) return a.words;
  // Each phrase is split at its breath points into back-to-back pieces, so long takes can be cut without clipping words.
  const out: Word[] = [];
  for (const p of a.phrases ?? []) {
    let from = p.start;
    for (const b of (a.breaths ?? []).filter((t) => t > p.start + 0.6 && t < p.end - 0.6)) {
      if (b - from < 0.6) continue;
      out.push({ text: "", start: from, end: b });
      from = b;
    }
    out.push({ text: "", start: from, end: p.end });
  }
  return out;
}

/**
 * Long analysed moments (some models answer in plain 6 s chunks) are split into ~3.5 s pieces so the planners can
 * cut inside them. The piece holding the moment's best frame keeps its hook score; the others rank a little lower.
 */
export function refineSegment(seg: Segment): Segment[] {
  const len = seg.end - seg.start;
  if (len <= 6) return [seg];
  const n = Math.ceil(len / 3.5);
  const step = len / n;
  return Array.from({ length: n }, (_, i) => {
    const start = seg.start + i * step;
    const end = start + step;
    const best = seg.bestMoment >= start && seg.bestMoment <= end;
    return {
      ...seg,
      id: `${seg.id}.${i + 1}`,
      start,
      end,
      bestMoment: best ? seg.bestMoment : (start + end) / 2,
      ...(seg.hookScore !== undefined ? { hookScore: best ? seg.hookScore : seg.hookScore * 0.85 } : {}),
      description: `${seg.description} (part ${i + 1} of ${n})`,
    };
  });
}

/** All usable moments, scored. Low-quality and user-excluded footage is removed here. */
export function candidates(ctx: PlanContext): Candidate[] {
  const out: Candidate[] = [];
  ctx.analyses.forEach((analysis) => {
    const assetIndex = ctx.assets.findIndex((a) => a.id === analysis.assetId);
    for (const seg of analysis.segments.flatMap(refineSegment)) {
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
    const pattern = shotBeatsFor(preset, ctx.beatInterval);
    const beats = pattern[Math.floor(ctx.random() * pattern.length)] ?? 2;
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
    const words = wordsFor(ctx, seg.assetId);
    let win = asset && words.length ? sentenceWindow(words, seg, asset.duration) : null;
    // No transcript: keep the whole spoken phrase (found from the audio), up to 8 s.
    if (!win && asset) {
      const p = speechSpans(ctx, seg.assetId).find((x) => x.end > seg.start && x.start < seg.end);
      if (p) win = [Math.max(0, p.start), Math.min(asset.duration, p.end, p.start + MAX_SPEECH_SHOT)];
    }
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

/** Width / height of the output for an aspect such as "9:16". */
export const aspectRatio = (aspect: string) => {
  const [w, h] = aspect.split(":").map(Number);
  return w && h ? w / h : 9 / 16;
};

/** The clip's shape differs enough from the output's that cropping loses a lot of the picture (blur fill is an option). */
export const offShape = (asset: { width: number; height: number }, aspect: string) => {
  if (!asset.width || !asset.height) return false;
  const r = aspectRatio(aspect);
  return Math.abs(asset.width / asset.height - r) / r > 0.25;
};

export function keepAudioFor(ctx: PlanContext, seg: Pick<Segment, "hasSpeech">): boolean {
  if (ctx.options.music !== "auto") return true;
  return ctx.preset.keepSpeech && seg.hasSpeech;
}
