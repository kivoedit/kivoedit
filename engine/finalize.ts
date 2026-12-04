import { endingMin, maxHold, pinGraphics, placeGraphics, shotFlow, storySlot } from "./flow";
import { offShape, type DraftPlan, type PlanContext } from "./plan-common";
import { allowedEffects, allowedTransitions, GRADES, LOOKS } from "./presets";
import { fillBeats, sequenceBeats } from "./beats";
import { timelineWords } from "./captions";
import { rulesGraphics, sanitizeGraphics } from "./graphics";
import { shotDuration, VELOCITY_GAIN, type EDL, type EditOptions, type Graphic, type MusicChoice, type Shot, type TextOverlay } from "./types";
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

  let shots: Shot[] = [];
  for (const raw of draft.shots) {
    const s = sanitize(raw);
    if (!s) continue;
    shots.push(s);
    used.push({ assetId: s.assetId, a: s.in, b: s.out });
  }

  // 1b. Shot flow (engine/flow.ts): no stutter cuts inside one take, no shot hogging the screen. Talking edits cut
  //     on words and "keep my cut" edits are the user's own, so both are left exactly as planned.
  const flowOn = !draft.jumpCut && !options.keepCut;
  const story = preset.order === "story";
  const recorded = new Map(ctx.assets.map((a, i) => [a.id, i]));
  const flow = (list: Shot[]) => (flowOn ? shotFlow(list, ctx, { story, hold: maxHold(ctx), recorded: options.note?.trim() ? undefined : recorded }) : list);
  const remember = () => used.splice(0, used.length, ...shots.map((s) => ({ assetId: s.assetId, a: s.in, b: s.out })));
  shots = flow(shots);
  remember();

  // 2. Too short? Add unused filler shots from the rule-based plan (story edits slot them in where they were filmed).
  //    The flow pass can shorten the edit (long holds trimmed), so filling runs again while fillers are left.
  const assetOrder = new Map(ctx.assets.map((a, i) => [a.id, i]));
  let total = shots.reduce((sum, s) => sum + shotDuration(s), 0);
  for (let round = 0; round < 3 && total < target - 0.5; round++) {
    let added = false;
    for (const f of fillers) {
      if (total >= target - 0.5) break;
      const s = sanitize(f);
      if (!s) continue;
      // Story edits slot a filler in where it was filmed; montages put it before the planned closing shot.
      if (story && shots.length) shots.splice(storySlot(shots, s, assetOrder), 0, s);
      else if (flowOn && shots.length > 1) shots.splice(shots.length - 1, 0, s);
      else shots.push(s);
      used.push({ assetId: s.assetId, a: s.in, b: s.out });
      total += shotDuration(s);
      added = true;
    }
    if (!added) break;
    shots = flow(shots);
    remember();
    total = shots.reduce((sum, s) => sum + shotDuration(s), 0);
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

  // 3b. Snapping can shave a little off each shot; the closing shot holds a moment longer to make up the length.
  total = shots.reduce((sum, s) => sum + shotDuration(s), 0);
  if (flowOn && total < target - 0.3) {
    const last = shots[shots.length - 1]!;
    // Only into footage no other shot shows.
    const nextUsed = Math.min(...shots.filter((s) => s !== last && s.assetId === last.assetId && s.in >= last.out - 0.01).map((s) => s.in), assets.get(last.assetId)!.duration);
    const room = (nextUsed - last.out) / last.speed;
    const add = Math.min(target - total, room, maxHold(ctx) - shotDuration(last));
    if (add > 0.05) {
      last.out += add * last.speed;
      used.push({ assetId: last.assetId, a: last.in, b: last.out });
    }
  }

  // 4. Too long? Talking edits drop whole sentences from the end. Other edits keep their planned closing shot (the
  //    payoff): whole shots just before it go first (their cuts sit on the beat, so the rest stay on it), then the
  //    closing shot is trimmed only down to endingMin, and anything left comes off the shot before it.
  total = shots.reduce((sum, s) => sum + shotDuration(s), 0);
  const trimTo = (s: Shot, seconds: number) => {
    s.out = s.in + seconds * s.speed;
  };
  if (!flowOn) {
    while (shots.length > 1 && total - shotDuration(shots[shots.length - 1]!) >= target - 0.05) {
      total -= shotDuration(shots.pop()!);
    }
    // Talking-head shots are whole phrases: never cut one mid-word to hit the exact length.
    if (total > target + 0.05 && !draft.jumpCut) {
      const last = shots[shots.length - 1]!;
      const keep = shotDuration(last) - (total - target);
      if (keep >= MIN_SHOT) trimTo(last, keep);
      else if (shots.length > 1) shots.pop();
    }
  } else {
    while (shots.length > 2 && total - shotDuration(shots[shots.length - 2]!) >= target - 0.05) {
      total -= shotDuration(shots.splice(shots.length - 2, 1)[0]!);
    }
    const last = shots[shots.length - 1]!;
    if (total > target + 0.05) {
      const fromLast = Math.min(total - target, Math.max(0, shotDuration(last) - endingMin(ctx)));
      if (fromLast > 0) {
        trimTo(last, shotDuration(last) - fromLast);
        total -= fromLast;
      }
    }
    if (total > target + 0.05 && shots.length > 1) {
      const prev = shots[shots.length - 2]!;
      const keep = shotDuration(prev) - (total - target);
      if (keep >= MIN_SHOT) trimTo(prev, keep);
      else trimTo(last, Math.max(MIN_SHOT, shotDuration(last) - (total - target)));
    }
  }

  // 4b. Velocity ramps (a template effect): each montage shot keeps its length on screen, so its cut stays on the beat,
  //     and plays VELOCITY_GAIN x as much footage: it races in, then drops into slow motion. A shot that plays its
  //     own sound, or whose clip runs out of footage, stays as it is.
  if (options.fx.velocity && !draft.jumpCut && !options.keepCut) {
    for (const s of shots) {
      if (s.keepAudio || s.velocity) continue;
      const asset = assets.get(s.assetId)!;
      const D = shotDuration(s);
      if (D < 0.45) continue;
      const need = D * VELOCITY_GAIN;
      const a = s.in + need <= asset.duration - 0.02 ? s.in : asset.duration - 0.02 - need;
      if (a < 0) continue;
      Object.assign(s, { in: a, out: a + need, speed: 1, velocity: true });
    }
  }

  shots[0]!.transitionIn = "cut";
  for (const s of shots) {
    s.in = round3(s.in);
    s.out = round3(s.out);
  }
  const duration = round3(shots.reduce((sum, s) => sum + shotDuration(s), 0));

  // 5. Motion graphics: AI graphics + legacy texts (as hooks), then de-cluttered. Spoken numbers become count-ups only
  //    when no AI planned the graphics (the AI labels them properly; the rules can't tell "11 labs" from a number).
  //    Overlays the planner tied to a shot follow that shot's footage to wherever the flow pass put it.
  //    A designed look puts a beat on every key phrase: the gaps the planner left are filled from the transcript and
  //    the beats play one at a time.
  const hooks: Graphic[] = draft.texts.map((x) => ({ type: "hook", start: x.start, end: x.end, text: x.text }));
  const dense = options.design !== "none" && options.graphics !== "off";
  const spoken = planner === "ai" && !dense ? [] : timelineWords({ shots }, ctx.analyses);
  const planned = flowOn ? placeGraphics(pinGraphics(draft.graphics ?? [], draft.shots), shots) : (draft.graphics ?? []);
  let pool = [...planned, ...hooks, ...rulesGraphics(duration, planner === "ai" ? [] : spoken, options.graphics)];
  if (dense) pool = sequenceBeats(fillBeats(sequenceBeats(pool), spoken, duration, options.graphics === "rich" ? 2.6 : 3.4));
  // Times are stored to the millisecond: timeline readers (the editor, agents over MCP) see 6.507, not 6.5070000000000014.
  const graphics = sanitizeGraphics(pool, duration, options.graphics, Boolean(draft.jumpCut), dense).map((g) => ({
    ...g,
    start: round3(g.start),
    end: round3(g.end),
  }));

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
    grade: options.colorGrade ? (options.fx.grade ? GRADES[options.fx.grade] : LOOKS[options.vibe].grade) : "",
    hookStyle: options.hookStyle ?? LOOKS[options.vibe].hook,
    ...(options.design !== "none" ? { design: options.design } : {}),
    beats: music && ctx.beats ? ctx.beats.filter((b) => b <= duration + 0.01) : undefined,
    beatPulse: options.animation === "minimal" ? 0 : LOOKS[options.vibe].beatPulse * (options.animation === "max" ? 1 : 0.6),
    ...(options.fx.flash || options.fx.shake || options.fx.letterbox ? { fx: { flash: options.fx.flash, shake: options.fx.shake, letterbox: options.fx.letterbox } } : {}),
    sfx: options.sfx,
    music,
    originalAudioVolume: options.music === "auto" ? preset.originalAudioVolume : 1,
    captions: options.captions,
    watermark: options.watermark,
    planner,
    title: draft.title.slice(0, 80),
    talking: Boolean(draft.jumpCut),
    vibe: options.vibe,
    ...(draft.broll?.length ? { broll: draft.broll } : {}),
    ...(draft.sounds?.length ? { sounds: draft.sounds.filter((c) => c.t >= 0 && c.t < duration) } : {}),
  };
}
