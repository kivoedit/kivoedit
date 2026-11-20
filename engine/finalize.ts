import { offShape, type DraftPlan, type PlanContext } from "./plan-common";
import { allowedEffects, allowedTransitions, LOOKS } from "./presets";
import { timelineWords } from "./captions";
import { rulesGraphics, sanitizeGraphics } from "./graphics";
import { shotDuration, type EDL, type EditOptions, type Graphic, type MusicChoice, type Shot, type TextOverlay } from "./types";
import { clamp, overlap, round3 } from "./util";

const MIN_SHOT = 0.35;

/** Output pixel size: the short side is 1080 (or 720) for every aspect ratio. */
export function outputSize(aspect: EditOptions["aspect"], resolution: EditOptions["resolution"]) {
  const short = resolution === "720p" ? 720 : 1080;
  const long = Math.round((short * 16) / 9 / 2) * 2;
  if (aspect === "1:1") return { width: short, height: short };
  if (aspect === "16:9") return { width: long, height: short };
  return { width: short, height: long };
}

/**
 * Turn any draft (AI or rules) into a safe, renderable EDL:
 * clamp times, enforce allowed effects, remove duplicate footage, snap cuts to the beat, hit the target length.
 * The AI can be wrong; this function is why a bad AI answer never produces a broken video.
 */
export function finalizeEdl(draft: DraftPlan, ctx: PlanContext, planner: "ai" | "rules", fillers: Shot[], music: MusicChoice | null): EDL {
  const { options, preset } = ctx;
  const assets = new Map(ctx.assets.map((a) => [a.id, a]));
  const effects = new Set(allowedEffects(preset, options.animation));
  const transitions = new Set(allowedTransitions(preset, options.animation));
  const target = options.length;

  // 1. Sanitize each shot.
  const used: Array<{ assetId: string; a: number; b: number }> = [];
  const isDuplicate = (s: Shot) => used.some((u) => u.assetId === s.assetId && overlap(u.a, u.b, s.in, s.out) > 0.5 * (s.out - s.in));
  const sanitize = (raw: Shot): Shot | null => {
    const asset = assets.get(raw.assetId);
    if (!asset) return null;
    const s: Shot = { ...raw };
    s.in = clamp(s.in, 0, asset.duration);
    s.out = clamp(s.out, 0, asset.duration);
    s.speed = clamp(s.speed || 1, 0.5, 2);
    if (shotDuration(s) < MIN_SHOT) return null;
    if (!effects.has(s.effect)) s.effect = "none";
    if (!transitions.has(s.transitionIn)) s.transitionIn = "cut";
    if (s.fit !== "blur" || !offShape(asset, options.aspect)) delete s.fit;
    if (isDuplicate(s)) return null;
    return s;
  };

  const shots: Shot[] = [];
  for (const raw of draft.shots) {
    const s = sanitize(raw);
    if (!s) continue;
    shots.push(s);
    used.push({ assetId: s.assetId, a: s.in, b: s.out });
  }

  // 2. Too short? Append unused filler shots from the rule-based plan.
  let total = shots.reduce((sum, s) => sum + shotDuration(s), 0);
  for (const f of fillers) {
    if (total >= target - 0.5) break;
    const s = sanitize(f);
    if (!s) continue;
    shots.push(s);
    used.push({ assetId: s.assetId, a: s.in, b: s.out });
    total += shotDuration(s);
  }
  if (!shots.length) throw new Error("The edit plan had no usable shots.");

  // 3. Snap every cut to the nearest beat (music only). Speech shots are only ever extended, never cut short.
  if (ctx.beats && ctx.beatInterval && !draft.jumpCut) {
    const tol = Math.max(0.2, 0.6 * ctx.beatInterval);
    let t = 0;
    for (const s of shots) {
      const asset = assets.get(s.assetId)!;
      const dur = shotDuration(s);
      const end = t + dur;
      let best: number | null = null;
      for (const bt of ctx.beats) {
        if (bt <= t + MIN_SHOT) continue;
        if (best === null || Math.abs(bt - end) < Math.abs(best - end)) best = bt;
        if (bt > end + tol) break;
      }
      if (best !== null && Math.abs(best - end) <= tol) {
        const newDur = best - t;
        const speechShot = s.keepAudio && preset.keepSpeech;
        if (!(speechShot && newDur < dur)) {
          const newOut = s.in + newDur * s.speed;
          if (newOut <= asset.duration) s.out = newOut;
          // Slide the start earlier only for non-speech shots (sliding speech would add half-words / repeat footage).
          else if (!speechShot && asset.duration - newDur * s.speed >= 0) {
            s.in = asset.duration - newDur * s.speed;
            s.out = asset.duration;
          }
        }
      }
      t += shotDuration(s);
    }
  }

  // 4. Too long? Drop shots from the end, then trim the last one to land exactly on the target.
  total = shots.reduce((sum, s) => sum + shotDuration(s), 0);
  while (shots.length > 1 && total - shotDuration(shots[shots.length - 1]!) >= target - 0.05) {
    total -= shotDuration(shots.pop()!);
  }
  // Talking-head shots are whole phrases: never cut one mid-word to hit the exact length.
  if (total > target + 0.05 && !draft.jumpCut) {
    const last = shots[shots.length - 1]!;
    const keep = shotDuration(last) - (total - target);
    if (keep >= MIN_SHOT) last.out = last.in + keep * last.speed;
    else if (shots.length > 1) shots.pop();
  }

  shots[0]!.transitionIn = "cut";
  for (const s of shots) {
    s.in = round3(s.in);
    s.out = round3(s.out);
  }
  const duration = round3(shots.reduce((sum, s) => sum + shotDuration(s), 0));

  // 5. Motion graphics: AI graphics + legacy texts (as hooks), then de-cluttered. Spoken numbers become count-ups only
  //    when no AI planned the graphics (the AI labels them properly; the rules can't tell "11 labs" from a number).
  const hooks: Graphic[] = draft.texts.map((x) => ({ type: "hook", start: x.start, end: x.end, text: x.text }));
  const spoken = planner === "ai" ? [] : timelineWords({ shots }, ctx.analyses);
  const graphics = sanitizeGraphics([...(draft.graphics ?? []), ...hooks, ...rulesGraphics(duration, spoken, options.graphics)], duration, options.graphics, Boolean(draft.jumpCut));

  const size = outputSize(options.aspect, options.resolution);
  return {
    version: 1,
    ...size,
    fps: 30,
    duration,
    shots,
    texts: [] as TextOverlay[],
    graphics,
    accent: LOOKS[options.vibe].accent,
    grade: options.colorGrade ? LOOKS[options.vibe].grade : "",
    hookStyle: options.hookStyle ?? LOOKS[options.vibe].hook,
    beats: music && ctx.beats ? ctx.beats.filter((b) => b <= duration + 0.01) : undefined,
    beatPulse: options.animation === "minimal" ? 0 : LOOKS[options.vibe].beatPulse * (options.animation === "max" ? 1 : 0.6),
    sfx: options.sfx,
    music,
    originalAudioVolume: options.music === "auto" ? preset.originalAudioVolume : 1,
    captions: options.captions,
    watermark: options.watermark,
    planner,
    title: draft.title.slice(0, 80),
    talking: Boolean(draft.jumpCut),
  };
}
