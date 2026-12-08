import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { analyzeGemini } from "./analyze-gemini";
import { analyzeHeuristic } from "./analyze-heuristic";
import { analyzeVision } from "./analyze-vision";
import { timelineWords } from "./captions";
import { config, loadEnv } from "./config";
import { finalizeEdl } from "./finalize";
import { AiUnavailable } from "./ai";
import { ingestFiles, makeProxy } from "./ingest";
import { beatGrid, chooseMusicStart, loadTracks, pickTrack } from "./music";
import { planWithAi } from "./plan-ai";
import type { DraftPlan, PlanContext } from "./plan-common";
import { planRules } from "./plan-rules";
import { planSpeechWithAi } from "./plan-speech";
import { applyPatch, parseInstruction, patchForFix, planRevision, quickTweaks, RevisionNotUnderstood, type Fix, type OptionsPatch } from "./plan-revise";
import { enhanceEdl } from "./enhance";
import { presetFor, VIBE_PRESETS, type VibePreset } from "./presets";
import { inspectRender } from "./qc";
import { renderEdl } from "./render";
import { sanitizeGraphics } from "./graphics";
import { outputSize } from "./finalize";
import { transcribe } from "./transcribe";
import {
  EditOptionsSchema,
  newUsage,
  shotDuration,
  VIBES,
  type Asset,
  type CaptionEdit,
  type ClipAnalysis,
  type EDL,
  type EditOptions,
  type EditOptionsInput,
  type ManualEdit,
  type MusicChoice,
  type Shot,
  type Usage,
  type Word,
} from "./types";
import { clamp, errorMessage, limiter, overlap, round3, seededRandom } from "./util";
import { detectVoice, type VoiceResult } from "./voice";

/**
 * Things the user should know about how a video was made. The worker turns these into chat notes
 * (with setup hints in development). Kept as codes so the wording lives in one place.
 */
export type Notice = "no_asr" | "asr_failed" | "no_ai" | "ai_failed" | "ai_quota" | "no_music_library" | "speech_from_audio" | "no_broll_source";

export { RevisionNotUnderstood, type Fix, type OptionsPatch };

const mergePatch = (a: OptionsPatch, b: OptionsPatch): OptionsPatch => ({ ...a, ...b, captions: { ...a.captions, ...b.captions }, fx: { ...a.fx, ...b.fx } });

/** Pick the track deterministically from (musicSeed, vibe), so revisions keep the same song unless asked. */
async function chooseMusic(options: EditOptions, preset: VibePreset): Promise<{ music: MusicChoice; beats: number[]; beatInterval: number } | null> {
  if (options.music !== "auto") return null;
  const tracks = await loadTracks(config.musicDir);
  // A template's music feel ("phonk" for a car edit) narrows the pick to tracks with that mood, when there are any.
  const feel = options.musicMood ? tracks.filter((t) => t.moods.includes(options.musicMood!)) : [];
  const track = pickTrack(feel.length ? feel : tracks, options.musicMood ? [options.musicMood, ...preset.musicMoods] : preset.musicMoods, seededRandom(options.musicSeed * 104729 + VIBES.indexOf(options.vibe)));
  if (!track) return null;
  const start = chooseMusicStart(track, options.length);
  return {
    music: { trackId: track.id, file: track.path, start, volume: preset.musicVolume, duck: preset.keepSpeech, bpm: track.bpm },
    beats: beatGrid(track, start, options.length),
    beatInterval: 60 / track.bpm,
  };
}

export type Stage = "ingest" | "analyze" | "transcribe" | "plan" | "render" | "done";

export interface Progress {
  stage: Stage;
  message: string;
  /** 0..1 overall progress. */
  pct: number;
}

export interface RevisionInput {
  /** The EDL of the version being changed. */
  previous: EDL;
  /** Free-text request from the chat, e.g. "make it 20 seconds and add more zooms". */
  instruction?: string;
  /** One-tap fix button. */
  fix?: Fix;
  /** Direct setting changes (e.g. the format picker). */
  patch?: OptionsPatch;
}

export interface EditJobInput {
  files: string[];
  /** For revisions: the options of the version being changed. */
  options: EditOptionsInput;
  revision?: RevisionInput;
  /** Output file. Defaults to <jobDir>/final.mp4 */
  output?: string;
  jobDir?: string;
  onProgress?: (p: Progress) => void;
}

export interface EditJobResult {
  output: string;
  jobDir: string;
  edl: EDL;
  analyses: ClipAnalysis[];
  timingsMs: Record<string, number>;
  usage: Usage;
  costUsd: number;
  warnings: string[];
  notices: Notice[];
  /** Options actually used (after a revision's changes). */
  options: EditOptions;
  /** Short message for the chat (revisions only). */
  reply: string | null;
  /** Content hashes of the source clips (the keys of their cached analyses and transcripts). */
  clipHashes: string[];
}

interface CachedAnalysis {
  source: ClipAnalysis["source"];
  summary: string;
  hasSpeech: boolean;
  segments: Array<Omit<ClipAnalysis["segments"][number], "id" | "assetId">>;
}

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch {
    return null;
  }
}

function fromCache(asset: Asset, c: CachedAnalysis): ClipAnalysis {
  return {
    assetId: asset.id,
    sha256: asset.sha256,
    source: c.source,
    summary: c.summary,
    hasSpeech: c.hasSpeech,
    segments: c.segments.map((s, i) => ({ ...s, id: `${asset.id}s${i + 1}`, assetId: asset.id })),
    words: [],
  };
}

function toCache(a: ClipAnalysis): CachedAnalysis {
  return {
    source: a.source,
    summary: a.summary,
    hasSpeech: a.hasSpeech,
    segments: a.segments.map(({ id: _id, assetId: _assetId, ...rest }) => rest),
  };
}

export function estimateCost(usage: Usage): number {
  const p = config.prices;
  return (
    (usage.geminiInputTokens / 1e6) * p.geminiInput +
    (usage.geminiOutputTokens / 1e6) * p.geminiOutput +
    ((usage.groqInputTokens ?? 0) / 1e6) * p.groqInput +
    ((usage.groqOutputTokens ?? 0) / 1e6) * p.groqOutput +
    (usage.whisperSeconds / 3600) * p.whisperPerHour
  );
}

/** Looks over the finished file. A problem is reported with the version, never fatal: the video still reaches the user. */
async function qualityCheck(edl: EDL, output: string, warnings: string[]): Promise<void> {
  try {
    edl.qc = await inspectRender(output, { width: edl.width, height: edl.height, fps: edl.fps, duration: edl.duration });
    for (const c of edl.qc.checks) if (c.status !== "pass") warnings.push(`Quality check, ${c.label.toLowerCase()}: ${c.detail}`);
  } catch (e) {
    warnings.push(`Quality check could not run: ${errorMessage(e).slice(0, 200)}`);
  }
}

/**
 * The whole product in one function: raw clips + options -> finished vertical video.
 * Every AI step has a non-AI fallback, and analysis/transcripts are cached by file hash,
 * so "Regenerate" and fix-ups only re-run planning + rendering.
 */
export async function runEdit(input: EditJobInput): Promise<EditJobResult> {
  loadEnv();
  let options = EditOptionsSchema.parse(input.options);
  let preset = presetFor(options);
  const jobDir = path.resolve(input.jobDir ?? path.join(config.workDir, "jobs", new Date().toISOString().replace(/[:.]/g, "-")));
  const cacheDir = path.join(config.workDir, "cache");
  await mkdir(path.join(jobDir, "proxy"), { recursive: true });
  await mkdir(path.join(jobDir, "audio"), { recursive: true });
  await mkdir(cacheDir, { recursive: true });

  const usage = newUsage();
  const warnings: string[] = [];
  const timingsMs: Record<string, number> = {};
  const report = (stage: Stage, message: string, pct: number) => input.onProgress?.({ stage, message, pct });
  const timed = async <T>(name: string, fn: () => Promise<T>): Promise<T> => {
    const t0 = performance.now();
    try {
      return await fn();
    } finally {
      timingsMs[name] = Math.round(performance.now() - t0);
    }
  };
  const useGemini = Boolean(config.geminiKey);
  // Quick AI viewing from frames (Groq vision): when Gemini is slow, out of quota or not set up.
  const useVision = Boolean(config.groqKey) && config.visionModel !== "off";
  // Planning reads text, so either provider can do it (ai.ts picks the order and falls back).
  const usePlanner = Boolean(config.geminiKey || config.groqKey);
  const run = limiter(config.concurrency);

  // 1. Ingest
  report("ingest", "Reading your clips", 0.02);
  const { assets, warnings: ingestWarnings } = await timed("ingest", () => ingestFiles(input.files, config.concurrency));
  warnings.push(...ingestWarnings);

  // 2. Understand each clip (cached by content hash). Listen first (from the audio, no API, cached): it decides
  //    which viewer each clip gets.
  report("analyze", "Listening to your clips", 0.05);
  const voice = await timed("voice", () => detectVoiceAll(assets, cacheDir, run));
  report("analyze", "Watching your clips", 0.08);
  let analyzed = 0;
  let quotaHit = false;
  const analyses = await timed("analyze", () =>
    Promise.all(
      assets.map((asset) =>
        run(async () => {
          // v2: medium-detail viewing + hook scores. Older cache files are simply re-watched once.
          // Best first: Gemini watching the video, then the vision model reading frames, then FFmpeg measurements.
          const geminiCache = path.join(cacheDir, `analysis-gemini-v2-${asset.sha256}.json`);
          const visionCache = path.join(cacheDir, `analysis-vision-v1-${asset.sha256}.json`);
          const heuristicCache = path.join(cacheDir, `analysis-heuristic-${asset.sha256}.json`);
          const cachedIn = async (file: string) => {
            const c = await readJson<CachedAnalysis>(file);
            return c ? fromCache(asset, c) : null;
          };
          // Gemini watches footage without talking (montages, B-roll), where picking the best shots is the whole edit.
          // Talking footage is edited from its transcript, so quick frame viewing is enough there and Gemini's cost and
          // wait are saved.
          const geminiHere = useGemini && !(useVision && voice.get(asset.id)?.speechLike);
          let result: ClipAnalysis | null = await cachedIn(geminiCache);
          if (!result && !geminiHere) result = useVision ? await cachedIn(visionCache) : await cachedIn(heuristicCache);
          if (!result) {
            const proxy = path.join(jobDir, "proxy", `${asset.id}.mp4`);
            await makeProxy(asset, proxy);
            if (geminiHere) {
              try {
                result = await analyzeGemini(asset, proxy, usage, useVision);
                await writeFile(geminiCache, JSON.stringify(toCache(result)));
              } catch (e) {
                if (e instanceof AiUnavailable && e.quota) quotaHit = true;
                warnings.push(`Gemini couldn't watch ${asset.name}${useVision ? ", used quick AI viewing instead" : ", used basic analysis instead"}: ${errorMessage(e).slice(0, 200)}`);
              }
            }
            if (!result && useVision) {
              result = await cachedIn(visionCache);
              if (!result) {
                try {
                  result = await analyzeVision(asset, proxy, usage);
                  await writeFile(visionCache, JSON.stringify(toCache(result)));
                } catch (e) {
                  warnings.push(`Quick AI viewing failed for ${asset.name}, used basic analysis instead: ${errorMessage(e).slice(0, 200)}`);
                }
              }
            }
            if (!result) {
              result = await analyzeHeuristic(asset, proxy);
              if (!useGemini && !useVision) await writeFile(heuristicCache, JSON.stringify(toCache(result)));
            }
          }
          report("analyze", `Watched ${++analyzed}/${assets.length} clips`, 0.08 + 0.37 * (analyzed / assets.length));
          return result;
        }),
      ),
    ),
  );
  const notices = new Set<Notice>();
  if (!useGemini && !useVision) {
    warnings.push("No GEMINI_API_KEY or GROQ_API_KEY: used basic (non-AI) footage analysis and the rule-based editor.");
    notices.add("no_ai");
  } else if (analyses.some((a) => a.source === "heuristic")) notices.add(quotaHit ? "ai_quota" : "ai_failed");

  // 3. Speech: the audio check above decides which clips to transcribe when the footage analysis is basic, and keeps
  //    talking footage whole (cut at pauses) when there's no transcript.
  report("transcribe", "Listening for speech", 0.46);
  const speechAssets = assets.filter((a) => {
    if (!a.hasAudio) return false;
    const an = analyses.find((x) => x.assetId === a.id)!;
    return voice.get(a.id)?.speechLike || (an.source === "gemini" && an.hasSpeech);
  });
  const { transcribed: transcribedIds, failed } = await timed("transcribe", () => transcribeAll(speechAssets, analyses, cacheDir, jobDir, usage, warnings, run));

  // Speech flags from the analyzer are guesses; the transcript is the truth, and the audio is the next best thing.
  for (const a of analyses) {
    const v = voice.get(a.assetId);
    if (transcribedIds.has(a.assetId)) {
      if (a.words.length === 0) {
        a.hasSpeech = false;
        for (const s of a.segments) s.hasSpeech = false;
      }
      continue;
    }
    if (v?.speechLike && v.phrases.length) {
      a.phrases = v.phrases;
      a.breaths = v.breaths ?? [];
      a.hasSpeech = true;
      for (const s of a.segments) s.hasSpeech = v.phrases.some((p) => overlap(p.start, p.end, s.start, s.end) >= 0.4 * (s.end - s.start));
      notices.add("speech_from_audio");
    } else if (a.source !== "gemini") {
      // Frames and FFmpeg can't hear: without speech in the audio, nobody talks.
      a.hasSpeech = false;
      for (const s of a.segments) s.hasSpeech = false;
    }
  }
  const spokeWithoutWords = analyses.some((a) => !transcribedIds.has(a.assetId) && (a.phrases?.length || (a.source === "gemini" && a.hasSpeech)));
  if (options.captions.enabled && spokeWithoutWords) {
    if (!config.groqKey) {
      warnings.push("No GROQ_API_KEY: captions were skipped.");
      notices.add("no_asr");
    } else if (failed.size) notices.add("asr_failed");
  }

  // Auto style / length (first edit only): decide from how much talking and usable footage there is.
  if (!input.revision && (options.autoVibe || options.autoLength)) {
    const total = assets.reduce((s, a) => s + a.duration, 0);
    const speech = analyses.reduce((s, a) => s + a.segments.filter((x) => x.hasSpeech).reduce((q, x) => q + (x.end - x.start), 0), 0);
    // Without a transcript, each spoken phrase counts as a few words.
    const spokenWords = analyses.reduce((s, a) => s + (a.words.length || (a.phrases?.length ?? 0) * 4), 0);
    const ratio = total ? speech / total : 0;
    if (options.autoVibe) {
      // Footage nobody talks in takes the reference video's style when there is one.
      const vibe = ratio > 0.6 && assets.length <= 3 && spokenWords > 20 ? "talking" : ratio > 0.3 && spokenWords > 10 ? "vlog" : (options.reference?.vibe ?? "hype");
      options = { ...options, vibe, autoVibe: false, ...(options.captionsAuto ? { captions: { ...options.captions, style: VIBE_PRESETS[vibe].defaultCaption } } : {}) };
      preset = presetFor(options);
    }
    if (options.autoLength) {
      const usable = analyses.reduce((s, a) => s + a.segments.filter((x) => x.quality >= 0.25).reduce((q, x) => q + (x.end - x.start), 0), 0);
      const talkTime = analyses.reduce(
        (s, a) => s + (a.words.length ? a.words.reduce((q, w) => q + (w.end - w.start), 0) * 1.2 : (a.phrases ?? []).reduce((q, p) => q + (p.end - p.start), 0)),
        0,
      );
      const length = preset.jumpCuts && talkTime > 0 ? Math.min(180, Math.max(10, Math.round(talkTime))) : Math.min(45, Math.max(10, Math.round((usable * 0.5) / 5) * 5));
      options = { ...options, length, autoLength: false };
    }
  }

  // Enhance mode keeps the whole cut: the target length is the footage itself (engine max 180 s).
  if (options.keepCut && !input.revision) {
    const total = assets.reduce((s, a) => s + a.duration, 0);
    options = { ...options, length: Math.min(180, Math.max(5, Math.ceil(total))), autoLength: false };
  }

  // 4. Revision: work out what the user wants changed (fix button, setting change or chat instruction)
  let reply: string | null = null;
  let revisionDraft: DraftPlan | null = null;
  if (input.revision) {
    report("plan", "Reading your request", 0.49);
    const r = input.revision;
    let patch: OptionsPatch = { ...(r.patch ?? {}) };
    if (r.fix) {
      const f = patchForFix(r.fix, options);
      patch = mergePatch(patch, f.patch);
      reply = f.reply;
    }
    if (r.instruction) {
      // Caption language, size and place and the finishing switches are set straight from the words ("captions in
      // Spanish", "bigger captions", "no emojis"), whichever editor answers the rest.
      patch = mergePatch(patch, quickTweaks(r.instruction, options).patch);
      let aiError: string | null = null;
      if (usePlanner) {
        try {
          const m = await chooseMusic(options, preset);
          const rctx: PlanContext = { assets, analyses, options, preset, beats: m?.beats ?? null, beatInterval: m?.beatInterval ?? null, random: seededRandom(options.seed) };
          const res = await timed("revise", () => planRevision(rctx, r.previous, r.instruction!, usage));
          patch = mergePatch(patch, res.patch);
          reply = res.reply;
          revisionDraft = res.draft;
        } catch (e) {
          aiError = errorMessage(e);
          warnings.push(`AI couldn't apply the request, used simple rules instead: ${aiError.slice(0, 200)}`);
          notices.add(e instanceof AiUnavailable && e.quota ? "ai_quota" : "ai_failed");
        }
      }
      if (!revisionDraft) {
        const parsed = parseInstruction(r.instruction, options);
        if (!parsed) {
          throw new RevisionNotUnderstood(
            aiError
              ? "The AI editor isn't available right now, so I couldn't make that change. Try again in a few minutes, or use a quick button like “Shorter” or “More motion”."
              : usePlanner
                ? "Sorry, I couldn't work out what to change. Try something like “make it 20 seconds”, “more zooms”, “no captions” or “start with the beach shot”."
                : "Without the AI connected I understand simple requests: “shorter”, “30 seconds”, “more zoom”, “calmer”, “no captions”, “square”, “new music” or “try again”.",
            aiError,
          );
        }
        patch = mergePatch(patch, parsed.patch);
        reply = parsed.reply;
      }
    }
    if (!reply && r.patch) reply = r.patch.aspect ? `Switched to ${r.patch.aspect}.` : "Updated your edit.";
    const captionsWereAuto = options.captionsAuto;
    options = EditOptionsSchema.parse(applyPatch(options, patch));
    // A new style brings its own captions unless the user chose a caption style.
    if (patch.captions?.style) options = { ...options, captionsAuto: false };
    else if (patch.vibe && captionsWereAuto) options = { ...options, captions: { ...options.captions, style: VIBE_PRESETS[options.vibe].defaultCaption } };
    preset = presetFor(options);
  }

  // 5. Music
  const random = seededRandom(options.seed * 7919 + options.length);
  const chosen = await chooseMusic(options, preset);
  if (options.music === "auto" && !chosen) {
    warnings.push("Music library is empty (assets/music/manifest.json): kept the clips' original audio instead.");
    notices.add("no_music_library");
    options = { ...options, music: "none" };
  }
  const music: MusicChoice | null = chosen?.music ?? null;

  // 6. Plan
  report("plan", "Planning the edit", 0.5);
  const ctx: PlanContext = { assets, analyses, options, preset, beats: chosen?.beats ?? null, beatInterval: chosen?.beatInterval ?? null, random };
  const edl = await timed("plan", async () => {
    const rules = planRules(ctx);
    let draft: DraftPlan = rules;
    let planner: EDL["planner"] = "rules";
    // Spare shots for topping an AI plan up to length. The rules plan stops at the target and mostly picks the same
    // best moments the AI did, so a deeper one (3x the length) is made for filling; finalize takes only what's free.
    let fillers = rules.jumpCut || options.keepCut ? rules.shots : planRules({ ...ctx, options: { ...options, length: Math.min(180, options.length * 3) } }).shots;
    // Talking videos with a transcript: the AI picks the story sentence by sentence; cuts stay word-exact.
    const speechPlan = rules.jumpCut && usePlanner && analyses.some((a) => a.words.length > 0);
    const planSpeech = async () => {
      const revise = input.revision ? { previous: input.revision.previous, instruction: input.revision.instruction ?? reply ?? "Apply the new settings." } : undefined;
      const d = await planSpeechWithAi(ctx, usage, options.keepCut ? rules.shots : null, revise);
      fillers = []; // the AI chose what to leave out; never pad it back with other sentences
      return d;
    };
    if (revisionDraft) {
      // A chat revision already produced the full new edit (talking videos re-plan the story with the request).
      draft = rules.jumpCut ? { ...revisionDraft, shots: rules.shots, jumpCut: true } : revisionDraft;
      if (speechPlan) {
        try {
          draft = await planSpeech();
        } catch (e) {
          warnings.push(`AI couldn't re-plan the talking edit, kept the simple cut: ${errorMessage(e).slice(0, 200)}`);
        }
      }
      planner = "ai";
    } else if (usePlanner) {
      try {
        if (speechPlan) draft = await planSpeech();
        else {
          draft = await planWithAi(ctx, usage);
          // Talking footage without a transcript keeps the cuts at pauses. The AI's graphic timings were for its own
          // shots, so only its opening hook still fits.
          if (rules.jumpCut) draft = { ...draft, shots: rules.shots, jumpCut: true, graphics: (draft.graphics ?? []).filter((g) => g.type === "hook" && g.start < 3) };
        }
        planner = "ai";
      } catch (e) {
        warnings.push(`AI planner failed, used the rule-based editor: ${errorMessage(e).slice(0, 200)}`);
        notices.add(e instanceof AiUnavailable && e.quota ? "ai_quota" : "ai_failed");
      }
    }
    return finalizeEdl(draft, ctx, planner, fillers, music);
  });
  edl.words = timelineWords(edl, analyses, options.captionEdits);
  edl.sources = sourcesOf(assets);
  // The finishing layer: key words in colour, zooms on them, emojis, and B-roll when something visual is named.
  report("plan", "Adding zooms, emojis and B-roll", 0.53);
  const enhanced = await timed("enhance", () => enhanceEdl(edl, options, warnings));
  if (enhanced.notes.includes("broll_no_source")) notices.add("no_broll_source");
  // Talking edits are as long as what's said (pauses and fillers removed), so a shorter result is expected there.
  if (edl.duration < options.length - 1 && !edl.talking) {
    warnings.push(`Not enough usable footage for ${options.length}s: the video is ${edl.duration.toFixed(1)}s.`);
  }
  await writeFile(path.join(jobDir, "edl.json"), JSON.stringify(edl, null, 2));
  await writeFile(path.join(jobDir, "analysis.json"), JSON.stringify(analyses, null, 2));

  // 7. Render
  const output = path.resolve(input.output ?? path.join(jobDir, "final.mp4"));
  report("render", "Rendering", 0.55);
  await timed("render", () =>
    renderEdl(edl, assets, edl.words ?? [], jobDir, output, (done, total) =>
      report("render", `Rendering ${done}/${total}`, 0.55 + 0.43 * (done / total)),
    ),
  );
  report("render", "Checking the video", 0.99);
  await timed("qc", () => qualityCheck(edl, output, warnings));
  // Saved again with what the render added (the effects it placed, the quality report).
  await writeFile(path.join(jobDir, "edl.json"), JSON.stringify(edl, null, 2));

  const costUsd = estimateCost(usage);
  const result: EditJobResult = { output, jobDir, edl, analyses, timingsMs, usage, costUsd, warnings, notices: [...notices], options, reply, clipHashes: assets.map((a) => a.sha256) };
  await writeFile(
    path.join(jobDir, "report.json"),
    JSON.stringify({ output, options, timingsMs, usage, costUsd, warnings, planner: edl.planner, shots: edl.shots.length }, null, 2),
  );
  report("done", "Done", 1);
  return result;
}

/* ---------------- shared steps ---------------- */

type Run = <T>(fn: () => Promise<T>) => Promise<T>;

export const sourcesOf = (assets: Asset[]): NonNullable<EDL["sources"]> =>
  assets.map((a) => ({ id: a.id, name: a.name, duration: round3(a.duration), width: a.width, height: a.height, hasAudio: a.hasAudio }));

/** Speech found from the audio of every clip that has sound (cached by file hash). */
async function detectVoiceAll(assets: Asset[], cacheDir: string, run: Run): Promise<Map<string, VoiceResult>> {
  const out = new Map<string, VoiceResult>();
  await Promise.all(
    assets
      .filter((a) => a.hasAudio)
      .map((asset) =>
        run(async () => {
          const cacheFile = path.join(cacheDir, `voice-v2-${asset.sha256}.json`);
          let v = await readJson<VoiceResult>(cacheFile);
          if (!v) {
            v = await detectVoice(asset).catch(() => null);
            if (v) await writeFile(cacheFile, JSON.stringify(v));
          }
          if (v) out.set(asset.id, v);
        }),
      ),
  );
  return out;
}

/**
 * Word-level transcripts (Groq Whisper, cached by file hash) for the given clips. Fills `words` in place.
 * Returns which clips got a transcript (possibly empty = no speech) and which failed.
 */
async function transcribeAll(
  speechAssets: Asset[],
  analyses: Array<Pick<ClipAnalysis, "assetId" | "words">>,
  cacheDir: string,
  jobDir: string,
  usage: Usage,
  warnings: string[],
  run: Run,
): Promise<{ transcribed: Set<string>; failed: Set<string> }> {
  const transcribed = new Set<string>();
  const failed = new Set<string>();
  await Promise.all(
    speechAssets.map((asset) =>
      run(async () => {
        const cacheFile = path.join(cacheDir, `words-${asset.sha256}.json`);
        let words = await readJson<Word[]>(cacheFile);
        if (!words) {
          if (!config.groqKey) return;
          try {
            words = await transcribe(asset, path.join(jobDir, "audio", `${asset.id}.flac`), usage);
            await writeFile(cacheFile, JSON.stringify(words));
          } catch (e) {
            warnings.push(`Transcription failed for ${asset.name}: ${errorMessage(e).slice(0, 200)}`);
            failed.add(asset.id);
            return;
          }
        }
        transcribed.add(asset.id);
        const a = analyses.find((x) => x.assetId === asset.id);
        if (a) a.words = words;
      }),
    ),
  );
  return { transcribed, failed };
}

/** Later corrections of the same word replace earlier ones. */
function mergeCaptionEdits(base: CaptionEdit[], next: CaptionEdit[]): CaptionEdit[] {
  const key = (e: CaptionEdit) => `${e.assetId}@${Math.round(e.start * 100)}`;
  const map = new Map(base.map((e) => [key(e), e]));
  for (const e of next) map.set(key(e), { ...e, text: e.text.trim().slice(0, 60) });
  return [...map.values()].slice(-3000);
}

/* ---------------- hand edits (timeline editor / agent timeline ops) ---------------- */

export interface ManualEditInput {
  files: string[];
  /** The version being changed. */
  previous: EDL;
  options: EditOptionsInput;
  edit: ManualEdit;
  output?: string;
  jobDir?: string;
  onProgress?: (p: Progress) => void;
  /** Longest timeline that may be rendered, in seconds (checked after clamping, before anything is rendered). */
  maxSeconds?: number;
}

/** A hand edit whose timeline is longer than the cap (lib/actions.ts refuses these before they are queued, too). */
export class TimelineTooLong extends Error {
  constructor(
    public readonly seconds: number,
    public readonly maxSeconds: number,
  ) {
    super(`The timeline is ${Math.round(seconds)} s long. Videos can be up to ${maxSeconds} s: trim or remove some shots.`);
    this.name = "TimelineTooLong";
  }
}

/**
 * Apply a hand edit to an existing version and render it. No AI and no re-planning: shots, text and captions come
 * out exactly as arranged, only clamped to what can be rendered. Transcripts come from the cache, or are made once
 * when captions need them.
 */
export async function runManualEdit(input: ManualEditInput): Promise<EditJobResult> {
  loadEnv();
  const prev = input.previous;
  const edit = input.edit;
  let options = EditOptionsSchema.parse(input.options);
  const jobDir = path.resolve(input.jobDir ?? path.join(config.workDir, "jobs", `manual-${Date.now()}`));
  const cacheDir = path.join(config.workDir, "cache");
  await mkdir(path.join(jobDir, "audio"), { recursive: true });
  await mkdir(cacheDir, { recursive: true });
  const usage = newUsage();
  const warnings: string[] = [];
  const notices = new Set<Notice>();
  const timingsMs: Record<string, number> = {};
  const report = (stage: Stage, message: string, pct: number) => input.onProgress?.({ stage, message, pct });
  const run = limiter(config.concurrency);

  report("ingest", "Reading your clips", 0.03);
  let t0 = performance.now();
  const { assets } = await ingestFiles(input.files, config.concurrency);
  timingsMs.ingest = Math.round(performance.now() - t0);
  const byId = new Map(assets.map((a) => [a.id, a]));

  if (edit.captions) options = { ...options, captions: { ...options.captions, ...edit.captions }, captionsAuto: edit.captions.style ? false : options.captionsAuto };
  if (edit.captionEdits?.length) options = { ...options, captionEdits: mergeCaptionEdits(options.captionEdits, edit.captionEdits) };
  if (edit.aspect) options = { ...options, aspect: edit.aspect };
  if (edit.sfx !== undefined) options = { ...options, sfx: edit.sfx };
  if (edit.finish) options = { ...options, ...edit.finish };

  // Music first, because turning it off brings back the sound of every clip.
  let music = prev.music;
  let originalAudioVolume = prev.originalAudioVolume;
  if (edit.music?.enabled === false && music) {
    music = null;
    originalAudioVolume = 1;
    options = { ...options, music: "original" };
  } else if (edit.music?.reroll || (edit.music?.enabled && !music)) {
    if (edit.music.reroll) options = { ...options, musicSeed: options.musicSeed + 1 };
    const total = (edit.shots ?? prev.shots).reduce((s, x) => s + shotDuration(x), 0);
    const m = await chooseMusic({ ...options, music: "auto", length: clamp(Math.round(total), 5, 180) }, VIBE_PRESETS[options.vibe]);
    if (m) {
      music = { ...m.music, volume: music?.volume ?? m.music.volume };
      options = { ...options, music: "auto" };
      originalAudioVolume = VIBE_PRESETS[options.vibe].originalAudioVolume;
    } else {
      notices.add("no_music_library");
      warnings.push("Music library is empty: no track to add.");
    }
  }
  if (music && edit.music?.volume !== undefined) music = { ...music, volume: edit.music.volume };
  if (edit.originalAudioVolume !== undefined) originalAudioVolume = edit.originalAudioVolume;

  // Shots exactly as arranged, clamped to the source clips.
  const shots: Shot[] = [];
  for (const raw of edit.shots ?? prev.shots) {
    const asset = byId.get(raw.assetId);
    if (!asset) continue;
    const s: Shot = { ...raw, speed: clamp(raw.speed || 1, 0.5, 2) };
    s.in = round3(clamp(Math.min(raw.in, raw.out), 0, asset.duration));
    s.out = round3(clamp(Math.max(raw.in, raw.out), 0, asset.duration));
    if (shotDuration(s) < 0.2) continue;
    // No music any more: every clip plays its own sound (unless this edit set sound per shot).
    if (!music && !edit.shots) s.keepAudio = true;
    if (!asset.hasAudio) s.keepAudio = false;
    shots.push(s);
  }
  if (!shots.length) throw new Error("The timeline has no clips left. Add at least one clip.");
  shots[0]!.transitionIn = "cut";
  const duration = round3(shots.reduce((sum, s) => sum + shotDuration(s), 0));
  if (input.maxSeconds && duration > input.maxSeconds + 0.5) throw new TimelineTooLong(duration, input.maxSeconds);

  // Transcripts for the clips whose sound is heard (cache first; transcribed once if captions are on).
  report("transcribe", "Loading captions", 0.12);
  const analyses: Array<Pick<ClipAnalysis, "assetId" | "words">> = assets.map((a) => ({ assetId: a.id, words: [] }));
  const heard = assets.filter((a) => a.hasAudio && shots.some((s) => s.assetId === a.id && s.keepAudio));
  t0 = performance.now();
  const voice = options.captions.enabled ? await detectVoiceAll(heard, cacheDir, run) : new Map<string, VoiceResult>();
  const needWords = heard.filter((a) => existsSync(path.join(cacheDir, `words-${a.sha256}.json`)) || (options.captions.enabled && voice.get(a.id)?.speechLike));
  const { transcribed } = await transcribeAll(needWords, analyses, cacheDir, jobDir, usage, warnings, run);
  timingsMs.transcribe = Math.round(performance.now() - t0);
  if (options.captions.enabled && heard.some((a) => voice.get(a.id)?.speechLike && !transcribed.has(a.id))) {
    notices.add(config.groqKey ? "asr_failed" : "no_asr");
  }

  const size = outputSize(options.aspect, options.resolution);
  // Text that now runs past the end (the video got shorter) slides back to end with the video instead of vanishing.
  const fitted = (edit.graphics ?? prev.graphics ?? []).map((g) => {
    const len = Math.max(0.5, g.end - g.start);
    return g.end > duration && g.type !== "progress" ? { ...g, start: Math.max(0, duration - len), end: duration } : g;
  });
  const graphics = sanitizeGraphics(fitted, duration, "rich", prev.talking ?? false);
  const edl: EDL = {
    ...prev,
    ...size,
    duration,
    shots,
    texts: [],
    graphics,
    sfx: options.sfx,
    music,
    originalAudioVolume,
    captions: options.captions,
    watermark: options.watermark,
    sources: sourcesOf(assets),
    strip: undefined,
    manual: true,
  };
  edl.words = timelineWords(edl, analyses, options.captionEdits);
  // Zooms, emojis and key words follow the new cut; B-roll keeps its footage and follows its words (no new searches).
  if (edl.talking) {
    const enhanced = await enhanceEdl(edl, options, warnings, { fetch: edit.finish?.broll === true });
    if (enhanced.notes.includes("broll_no_source")) notices.add("no_broll_source");
  }

  const output = path.resolve(input.output ?? path.join(jobDir, "final.mp4"));
  report("render", "Rendering", 0.2);
  t0 = performance.now();
  await renderEdl(edl, assets, edl.words, jobDir, output, (done, total) => report("render", `Rendering ${done}/${total}`, 0.2 + 0.79 * (done / total)));
  timingsMs.render = Math.round(performance.now() - t0);
  await qualityCheck(edl, output, warnings);
  await writeFile(path.join(jobDir, "edl.json"), JSON.stringify(edl, null, 2));
  report("done", "Done", 1);
  return {
    output,
    jobDir,
    edl,
    analyses: [],
    timingsMs,
    usage,
    costUsd: estimateCost(usage),
    warnings,
    notices: [...notices],
    options,
    reply: edit.summary ? `Done: ${edit.summary}` : "Applied your changes.",
    clipHashes: assets.map((a) => a.sha256),
  };
}
