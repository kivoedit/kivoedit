import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { analyzeGemini } from "./analyze-gemini";
import { analyzeHeuristic } from "./analyze-heuristic";
import { timelineWords } from "./captions";
import { config, loadEnv } from "./config";
import { finalizeEdl } from "./finalize";
import { ingestFiles, makeProxy } from "./ingest";
import { beatGrid, chooseMusicStart, loadTracks, pickTrack } from "./music";
import { planWithAi } from "./plan-ai";
import type { DraftPlan, PlanContext } from "./plan-common";
import { planRules } from "./plan-rules";
import { applyPatch, parseInstruction, patchForFix, planRevision, RevisionNotUnderstood, type Fix, type OptionsPatch } from "./plan-revise";
import { VIBE_PRESETS, type VibePreset } from "./presets";
import { renderEdl } from "./render";
import { transcribe } from "./transcribe";
import {
  EditOptionsSchema,
  newUsage,
  VIBES,
  type Asset,
  type ClipAnalysis,
  type EDL,
  type EditOptions,
  type EditOptionsInput,
  type MusicChoice,
  type Usage,
  type Word,
} from "./types";
import { errorMessage, limiter, seededRandom } from "./util";

export { RevisionNotUnderstood, type Fix, type OptionsPatch };

const mergePatch = (a: OptionsPatch, b: OptionsPatch): OptionsPatch => ({ ...a, ...b, captions: { ...a.captions, ...b.captions } });

/** Pick the track deterministically from (musicSeed, vibe), so revisions keep the same song unless asked. */
async function chooseMusic(options: EditOptions, preset: VibePreset): Promise<{ music: MusicChoice; beats: number[]; beatInterval: number } | null> {
  if (options.music !== "auto") return null;
  const track = pickTrack(await loadTracks(config.musicDir), preset.musicMoods, seededRandom(options.musicSeed * 104729 + VIBES.indexOf(options.vibe)));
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
  /** Options actually used (after a revision's changes). */
  options: EditOptions;
  /** Short message for the chat (revisions only). */
  reply: string | null;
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
    (usage.whisperSeconds / 3600) * p.whisperPerHour
  );
}

/**
 * The whole product in one function: raw clips + options -> finished vertical video.
 * Every AI step has a non-AI fallback, and analysis/transcripts are cached by file hash,
 * so "Regenerate" and fix-ups only re-run planning + rendering.
 */
export async function runEdit(input: EditJobInput): Promise<EditJobResult> {
  loadEnv();
  let options = EditOptionsSchema.parse(input.options);
  let preset = VIBE_PRESETS[options.vibe];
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
  const run = limiter(config.concurrency);

  // 1. Ingest
  report("ingest", "Reading your clips", 0.02);
  const { assets, warnings: ingestWarnings } = await timed("ingest", () => ingestFiles(input.files, config.concurrency));
  warnings.push(...ingestWarnings);

  // 2. Understand each clip (cached by content hash)
  report("analyze", "Watching your clips", 0.08);
  let analyzed = 0;
  const analyses = await timed("analyze", () =>
    Promise.all(
      assets.map((asset) =>
        run(async () => {
          const geminiCache = path.join(cacheDir, `analysis-gemini-${asset.sha256}.json`);
          const heuristicCache = path.join(cacheDir, `analysis-heuristic-${asset.sha256}.json`);
          const cached = (await readJson<CachedAnalysis>(geminiCache)) ?? (useGemini ? null : await readJson<CachedAnalysis>(heuristicCache));
          let result: ClipAnalysis;
          if (cached) {
            result = fromCache(asset, cached);
          } else {
            const proxy = path.join(jobDir, "proxy", `${asset.id}.mp4`);
            await makeProxy(asset, proxy);
            if (useGemini) {
              try {
                result = await analyzeGemini(asset, proxy, usage);
                await writeFile(geminiCache, JSON.stringify(toCache(result)));
              } catch (e) {
                warnings.push(`AI analysis failed for ${asset.name}, used basic analysis instead: ${errorMessage(e).slice(0, 200)}`);
                result = await analyzeHeuristic(asset, proxy);
              }
            } else {
              result = await analyzeHeuristic(asset, proxy);
              await writeFile(heuristicCache, JSON.stringify(toCache(result)));
            }
          }
          report("analyze", `Watched ${++analyzed}/${assets.length} clips`, 0.08 + 0.37 * (analyzed / assets.length));
          return result;
        }),
      ),
    ),
  );
  if (!useGemini) warnings.push("No GEMINI_API_KEY: used basic (non-AI) footage analysis and the rule-based editor.");

  // 3. Transcribe speech (for captions and for keeping sentences whole)
  const speechAssets = assets.filter((a) => a.hasAudio && analyses.find((x) => x.assetId === a.id)?.hasSpeech);
  /** Assets with a successful transcript (possibly empty = no speech). Failed transcriptions are not included. */
  const transcribedIds = new Set<string>();
  // Always transcribe speech when a key is set: it's cheap (~$0.04/hour) and helps planning even with captions off.
  if (speechAssets.length) {
    if (!config.groqKey) {
      if (options.captions.enabled) warnings.push("No GROQ_API_KEY: captions were skipped.");
    } else {
      report("transcribe", "Listening for speech", 0.47);
      await timed("transcribe", () =>
        Promise.all(
          speechAssets.map((asset) =>
            run(async () => {
              const cacheFile = path.join(cacheDir, `words-${asset.sha256}.json`);
              let words = await readJson<Word[]>(cacheFile);
              if (!words) {
                try {
                  words = await transcribe(asset, path.join(jobDir, "audio", `${asset.id}.flac`), usage);
                  await writeFile(cacheFile, JSON.stringify(words));
                } catch (e) {
                  warnings.push(`Transcription failed for ${asset.name}: ${errorMessage(e).slice(0, 200)}`);
                  return;
                }
              }
              transcribedIds.add(asset.id);
              analyses.find((x) => x.assetId === asset.id)!.words = words;
            }),
          ),
        ),
      );
    }
  }

  // Speech flags from the analyzer are guesses; the transcript is the truth.
  // - Transcript found no words -> no speech.
  // - Basic (heuristic) analysis with no transcript -> can't tell speech from noise, so don't treat it as speech.
  for (const a of analyses) {
    const transcribed = transcribedIds.has(a.assetId);
    if ((transcribed && a.words.length === 0) || (!transcribed && a.source === "heuristic")) {
      a.hasSpeech = false;
      for (const s of a.segments) s.hasSpeech = false;
    }
  }

  // Auto style / length (first edit only): decide from how much talking and usable footage there is.
  if (!input.revision && (options.autoVibe || options.autoLength)) {
    const total = assets.reduce((s, a) => s + a.duration, 0);
    const speech = analyses.reduce((s, a) => s + a.segments.filter((x) => x.hasSpeech).reduce((q, x) => q + (x.end - x.start), 0), 0);
    const spokenWords = analyses.reduce((s, a) => s + a.words.length, 0);
    const ratio = total ? speech / total : 0;
    if (options.autoVibe) {
      const vibe = ratio > 0.6 && assets.length <= 3 && spokenWords > 20 ? "talking" : ratio > 0.3 && spokenWords > 10 ? "vlog" : "hype";
      options = { ...options, vibe, autoVibe: false, ...(options.captionsAuto ? { captions: { ...options.captions, style: VIBE_PRESETS[vibe].defaultCaption } } : {}) };
      preset = VIBE_PRESETS[vibe];
    }
    if (options.autoLength) {
      const usable = analyses.reduce((s, a) => s + a.segments.filter((x) => x.quality >= 0.25).reduce((q, x) => q + (x.end - x.start), 0), 0);
      const talkTime = analyses.reduce((s, a) => s + a.words.reduce((q, w) => q + (w.end - w.start), 0), 0) * 1.2;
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
      if (useGemini) {
        try {
          const m = await chooseMusic(options, preset);
          const rctx: PlanContext = { assets, analyses, options, preset, beats: m?.beats ?? null, beatInterval: m?.beatInterval ?? null, random: seededRandom(options.seed) };
          const res = await timed("revise", () => planRevision(rctx, r.previous, r.instruction!, usage));
          patch = mergePatch(patch, res.patch);
          reply = res.reply;
          revisionDraft = res.draft;
        } catch (e) {
          warnings.push(`AI couldn't apply the request, used simple rules instead: ${errorMessage(e).slice(0, 200)}`);
        }
      }
      if (!revisionDraft) {
        const parsed = parseInstruction(r.instruction, options);
        if (!parsed) {
          throw new RevisionNotUnderstood(
            useGemini
              ? "Sorry, I couldn't work out what to change. Try something like “make it 20 seconds”, “more zooms”, “no captions” or “start with the beach shot”."
              : "Without the AI connected I understand simple requests: “shorter”, “30 seconds”, “more zoom”, “calmer”, “no captions”, “square”, “new music” or “try again”.",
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
    preset = VIBE_PRESETS[options.vibe];
  }

  // 5. Music
  const random = seededRandom(options.seed * 7919 + options.length);
  const chosen = await chooseMusic(options, preset);
  if (options.music === "auto" && !chosen) {
    warnings.push("Music library is empty (assets/music/manifest.json): kept the clips' original audio instead.");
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
    if (revisionDraft) {
      // A chat revision already produced the full new edit.
      draft = rules.jumpCut ? { ...revisionDraft, shots: rules.shots, jumpCut: true } : revisionDraft;
      planner = "ai";
    } else if (useGemini) {
      try {
        draft = await planWithAi(ctx, usage);
        // Talking heads keep the word-exact jump cuts; the AI contributes hooks and graphics.
        if (rules.jumpCut) draft = { ...draft, shots: rules.shots, jumpCut: true };
        planner = "ai";
      } catch (e) {
        warnings.push(`AI planner failed, used the rule-based editor: ${errorMessage(e).slice(0, 200)}`);
      }
    }
    return finalizeEdl(draft, ctx, planner, rules.shots, music);
  });
  if (edl.duration < options.length - 1) {
    warnings.push(`Not enough usable footage for ${options.length}s: the video is ${edl.duration.toFixed(1)}s.`);
  }
  await writeFile(path.join(jobDir, "edl.json"), JSON.stringify(edl, null, 2));
  await writeFile(path.join(jobDir, "analysis.json"), JSON.stringify(analyses, null, 2));

  // 7. Render
  const output = path.resolve(input.output ?? path.join(jobDir, "final.mp4"));
  report("render", "Rendering", 0.55);
  await timed("render", () =>
    renderEdl(edl, assets, timelineWords(edl, analyses), jobDir, output, (done, total) =>
      report("render", `Rendering ${done}/${total}`, 0.55 + 0.44 * (done / total)),
    ),
  );

  const costUsd = estimateCost(usage);
  const result: EditJobResult = { output, jobDir, edl, analyses, timingsMs, usage, costUsd, warnings, options, reply };
  await writeFile(
    path.join(jobDir, "report.json"),
    JSON.stringify({ output, options, timingsMs, usage, costUsd, warnings, planner: edl.planner, shots: edl.shots.length }, null, 2),
  );
  report("done", "Done", 1);
  return result;
}
