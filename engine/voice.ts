import { ffmpeg } from "./ffmpeg";
import type { Asset } from "./types";
import { round3 } from "./util";

export interface VoiceResult {
  /** Spoken phrases (seconds in the clip), separated by real pauses. */
  phrases: Array<{ start: number; end: number }>;
  /** Share of the clip covered by phrases. */
  ratio: number;
  /** The audio behaves like speech (syllable-rate level changes and frequent pauses), not music or steady noise. */
  speechLike: boolean;
  /** Short dips inside phrases (breaths, ends of words): safe places to cut a long take without clipping a word. */
  breaths?: number[];
  /** The measurements behind the decision (for tuning and logs). */
  cues?: { modulation: number; pausesPerMin: number; coverage: number; floor: number; peak: number; rhythm: number; phrases: number };
}

const FRAME = 0.05; // 50 ms analysis frames

const percentile = (xs: number[], p: number) => {
  if (!xs.length) return -100;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(p * (s.length - 1))))]!;
};

/**
 * Finds speech without a transcript, from the level of the speech band (180 Hz – 3.8 kHz) in 50 ms frames.
 * Speech rises and falls with every syllable and stops for breaths; music and room noise stay comparatively flat.
 * Used only when speech recognition isn't available, so talking footage is never chopped mid-sentence or buried
 * under music. It errs towards "speech": treating a noisy clip as speech only makes the edit calmer.
 */
export async function detectVoice(asset: Pick<Asset, "path" | "duration" | "hasAudio">): Promise<VoiceResult> {
  const none: VoiceResult = { phrases: [], ratio: 0, speechLike: false };
  if (!asset.hasAudio || asset.duration < 1) return none;
  const { stderr } = await ffmpeg([
    "-loglevel",
    "info",
    "-i",
    asset.path,
    "-vn",
    "-ac",
    "1",
    "-af",
    "aresample=16000,highpass=f=180,lowpass=f=3800,asetnsamples=n=800:p=0," +
      "astats=metadata=1:reset=1:measure_perchannel=none:measure_overall=RMS_level," +
      "ametadata=mode=print:key=lavfi.astats.Overall.RMS_level",
    "-f",
    "null",
    "-",
  ]);
  const levels: number[] = [];
  for (const line of stderr.split(/\r?\n/)) {
    const m = line.match(/lavfi\.astats\.Overall\.RMS_level=(-?[\d.]+|-?inf)/);
    if (m) levels.push(m[1]!.includes("inf") ? -100 : Math.max(-100, Number(m[1])));
  }
  if (levels.length < 20) return none;

  const floor = percentile(levels, 0.1);
  const peak = percentile(levels, 0.95);
  if (peak < -55 || peak - floor < 8) return none; // silence or steady noise

  // A frame is "active" when it is well above the noise floor and within ~30 dB of the loud parts.
  const threshold = Math.max(floor + 0.35 * (peak - floor), peak - 30, floor + 6);
  const active = levels.map((l) => l > threshold);

  // Close micro-gaps inside words (< 0.25 s), then drop blips (< 0.15 s).
  const fill = (arr: boolean[], value: boolean, maxRun: number) => {
    let i = 0;
    while (i < arr.length) {
      if (arr[i] === value) {
        i++;
        continue;
      }
      let j = i;
      while (j < arr.length && arr[j] !== value) j++;
      if (i > 0 && j < arr.length && j - i <= maxRun) for (let k = i; k < j; k++) arr[k] = value;
      i = j;
    }
  };
  fill(active, true, 5);
  // blips: runs of true shorter than 3 frames become false
  for (let i = 0; i < active.length; ) {
    if (!active[i]) {
      i++;
      continue;
    }
    let j = i;
    while (j < active.length && active[j]) j++;
    if (j - i < 3) for (let k = i; k < j; k++) active[k] = false;
    i = j;
  }

  // Runs -> phrases (merge gaps < 0.3 s), padded a little so first/last syllables aren't clipped.
  const raw: Array<{ start: number; end: number }> = [];
  for (let i = 0; i < active.length; ) {
    if (!active[i]) {
      i++;
      continue;
    }
    let j = i;
    while (j < active.length && active[j]) j++;
    raw.push({ start: i * FRAME, end: j * FRAME });
    i = j;
  }
  const phrases: Array<{ start: number; end: number }> = [];
  for (const p of raw) {
    const last = phrases[phrases.length - 1];
    if (last && p.start - last.end < 0.3) last.end = p.end;
    else phrases.push({ ...p });
  }
  for (const p of phrases) {
    p.start = round3(Math.max(0, p.start - 0.06));
    p.end = round3(Math.min(asset.duration, p.end + 0.1));
  }

  const covered = phrases.reduce((s, p) => s + (p.end - p.start), 0);
  const ratio = covered / asset.duration;

  // Speech cues: level changes frame to frame (syllables) and how often it pauses (≥ 0.15 s dips while talking).
  let diffSum = 0;
  let diffN = 0;
  let pauses = 0;
  let dip = 0;
  const dipOnsets: number[] = [];
  for (let i = 1; i < levels.length; i++) {
    const inside = phrases.some((p) => i * FRAME >= p.start && i * FRAME <= p.end);
    if (!inside) continue;
    diffSum += Math.abs(levels[i]! - levels[i - 1]!);
    diffN++;
    if (levels[i]! < threshold - 3) {
      if (dip === 0) dipOnsets.push(i * FRAME);
      dip++;
    } else {
      if (dip >= 3) pauses++;
      dip = 0;
    }
  }
  pauses += Math.max(0, phrases.length - 1);
  const modulation = diffN ? diffSum / diffN : 0;
  const pausesPerMin = covered > 0 ? pauses / (covered / 60) : 0;
  // Beats dip at a steady rhythm; speech pauses are irregular. Coefficient of variation of the gaps between dips.
  const gaps = dipOnsets.slice(1).map((t, i) => t - dipOnsets[i]!);
  const mean = gaps.reduce((s, g) => s + g, 0) / (gaps.length || 1);
  const cv = gaps.length >= 6 && mean > 0 ? Math.sqrt(gaps.reduce((s, g) => s + (g - mean) ** 2, 0) / gaps.length) / mean : 1;
  const rhythmic = cv < 0.25;
  // Speech comes in phrases: one unbroken run over most of a long clip is music, not talking.
  const longest = phrases.reduce((m, p) => Math.max(m, p.end - p.start), 0);
  const phrased = phrases.length >= 2 || longest < 12;
  const speechLike = ratio >= 0.12 && modulation >= 2.2 && pausesPerMin >= 5 && !rhythmic && phrased;

  // Breath points: the quietest frame of each ≥ 100 ms dip inside a phrase (before gap-filling closed it).
  const breaths: number[] = [];
  if (speechLike) {
    for (let i = 1; i < levels.length; ) {
      if (levels[i]! >= threshold - 3) {
        i++;
        continue;
      }
      let j = i;
      let low = i;
      while (j < levels.length && levels[j]! < threshold - 3) {
        if (levels[j]! < levels[low]!) low = j;
        j++;
      }
      const t = low * FRAME + FRAME / 2;
      if (j - i >= 2 && phrases.some((p) => t > p.start + 0.4 && t < p.end - 0.4)) breaths.push(round3(t));
      i = j;
    }
  }

  return {
    phrases: speechLike ? phrases : [],
    ratio: speechLike ? ratio : 0,
    speechLike,
    breaths,
    cues: { modulation: round3(modulation), pausesPerMin: Math.round(pausesPerMin), coverage: round3(ratio), floor: Math.round(floor), peak: Math.round(peak), rhythm: round3(cv), phrases: phrases.length },
  };
}
