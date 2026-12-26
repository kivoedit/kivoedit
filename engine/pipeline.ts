import { existsSync } from "node:fs";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { analyzeHeuristic } from "./analyze-heuristic";
import { analyzeVision, claudeViews, visionReady } from "./analyze-vision";
import { timelineWords } from "./captions";
import { config, loadEnv } from "./config";
import { finalizeEdl } from "./finalize";
import { throwIfJobAborted } from "./abort";
import { AiEditor } from "./agent-tools";
import { applyArt, artDirect, type ArtChoice } from "./art-director";
import { chooseAutoSkill } from "./diversity";
import { revisionMayRecut } from "./quality";
import { aiReady, AiUnavailable, claudeModelFor } from "./ai";
import { ingestFiles, makeProxy } from "./ingest";
import { chooseTrack, loadTracks, pickForEdit, type ChosenMusic } from "./music";
import type { Part } from "./part";
import { planWithAi } from "./plan-ai";
import type { DraftPlan, PlanContext } from "./plan-common";
import { planPart } from "./plan-part";
import { planRules } from "./plan-rules";
import { planSpeechWithAi } from "./plan-speech";
import { applyPatch, parseInstruction, patchForFix, planRevision, quickTweaks, RevisionNotUnderstood, settingsLabel, withLook, type Fix, type OptionsPatch } from "./plan-revise";
import { enhanceEdl } from "./enhance";
import { presetFor, VIBE_PRESETS, type VibePreset } from "./presets";
import { inspectRender, stripPlan, type QcStills } from "./qc";
import { renderEdl } from "./render";
import { jobProfile, stepTimer, within, type JobFacts, type Note, type Report } from "./steps";
import { deriveCut, deriveEdl, heardSources, musicWanted } from "./derive";
import { emojiAvailable } from "./emoji-files";
import { followSpeakers, tracked } from "./track";
import { transcribe } from "./transcribe";
import {
  addUsages,
  BRIEF_MAX,
  EditOptionsSchema,
  FX_KEYS,
  handEditMaxSeconds,
  newUsage,
  type Asset,
  type ClipAnalysis,
  type EDL,
  type EditOptions,
  type EditOptionsInput,
  type ManualEdit,
  type MusicChoice,
  type Usage,
  type Word,
} from "./types";
import { errorMessage, limiter, overlap, round3, seededRandom } from "./util";
import { detectVoice, type VoiceResult } from "./voice";

/**
 * Things the user should know about how a video was made. The worker turns these into chat notes
 * (with setup hints in development). Kept as codes so the wording lives in one place.
 */
export type Notice = "no_asr" | "asr_failed" | "no_ai" | "ai_failed" | "ai_quota" | "no_music_library" | "speech_from_audio" | "no_broll_source";

export { RevisionNotUnderstood, type Fix, type OptionsPatch };

const mergePatch = (a: OptionsPatch, b: OptionsPatch): OptionsPatch => ({ ...a, ...b, captions: { ...a.captions, ...b.captions }, fx: { ...a.fx, ...b.fx } });

/** Pick the track deterministically from (musicSeed, vibe), so revisions keep the same song unless asked (engine/music-pick.ts). */
async function chooseMusic(options: EditOptions, preset: VibePreset): Promise<ChosenMusic | null> {
  if (options.music !== "auto") return null;
  return chooseTrack(await loadTracks(config.musicDir), options, preset);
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
  /** Change only these shots (with `instruction`): everything else stays exactly as it is. */
  part?: Part;
}

export interface EditJobInput {
  files: string[];
  /** For revisions: the options of the version being changed. */
  options: EditOptionsInput;
  revision?: RevisionInput;
  /** Output file. Defaults to <jobDir>/final.mp4 */
  output?: string;
  jobDir?: string;
  /** The project's render cache folder, kept between versions (engine/render-cache.ts). Unset: nothing is reused. */
  renderCache?: string;
  onProgress?: (p: Progress) => void;
  /** The job's steps as they start, move and end (engine/steps.ts): ingest, analyze, plan, render.look.matte, … */
  onStep?: Report["onStep"];
  /** What the job's time depends on, as soon as it is known: the footage's length, then the planned video's. */
  onFacts?: (facts: JobFacts) => void;
  /** The edit is planned and about to render: the editor plays it live meanwhile. Errors are ignored. */
  onPlanned?: (edl: EDL, options: EditOptions) => Promise<void> | void;
  /** KivoEdit's director on this first edit (directFirstEdit): true or false; unset = AI_DIRECTOR (config.aiDirector). */
  director?: boolean;
}

/** All the footage, seconds (one decimal). */
const footageSeconds = (assets: Array<{ duration: number }>) => Math.round(assets.reduce((sum, a) => sum + a.duration, 0) * 10) / 10;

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
  /** Short message for the chat: a revision's answer, or the director's note on a first edit it made. */
  reply: string | null;
  /**
   * The director on a first edit: "made" = it made this edit (it counts against the plan's allowance); "off" = a first
   * edit of someone talking that it would have made, but this job turned it off (EditJobInput.director false, e.g. the
   * allowance is used). Unset otherwise: a revision, no one talking, AI_DIRECTOR=off, or it failed and the draft rendered.
   */
  director?: "made" | "off";
  /** Content hashes of the source clips (the keys of their cached analyses and transcripts). */
  clipHashes: string[];
  /** The cover and the timeline strip, made in the quality check's decode; missing when that failed. */
  stills?: Stills;
}

export interface Stills {
  thumb?: string;
  strip?: { file: string; count: number; w: number; h: number };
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

/** The job's AI bill: Claude priced call by call, Groq's tokens and Whisper's audio at their rates (docs/COSTS.md). */
export function estimateCost(usage: Usage): number {
  const p = config.prices;
  return (
    (usage.claudeUsd ?? 0) +
    ((usage.groqInputTokens ?? 0) / 1e6) * p.groqInput +
    ((usage.groqOutputTokens ?? 0) / 1e6) * p.groqOutput +
    (usage.whisperSeconds / 3600) * p.whisperPerHour
  );
}

/**
 * The version's cover and timeline strip, beside the output. Old ones are removed first: they are made by the final
 * render pass (or, if that could not, by the quality check), and a stale file must not pass for a new one.
 */
async function stillsFor(edl: EDL, output: string): Promise<QcStills> {
  const base = output.replace(/\.mp4$/i, "");
  const plan = stripPlan(edl);
  const want: QcStills = { thumb: { at: Math.min(1, edl.duration / 3), out: `${base}.cover.jpg` }, ...(plan ? { strip: { ...plan, out: `${base}.strip.jpg` } } : {}) };
  await Promise.all([want.thumb?.out, want.strip?.out].filter((f): f is string => Boolean(f)).map((f) => rm(f, { force: true })));
  return want;
}

/**
 * Looks over the finished file. A problem is reported with the version, never fatal: the video still reaches the user.
 * `log`: the final pass measured the picture already (RenderResult.qcLog), so only the sound is decoded here.
 */
async function qualityCheck(edl: EDL, output: string, warnings: string[], want: QcStills, log?: string): Promise<Stills> {
  const plan = want.strip;
  try {
    edl.qc = await inspectRender(output, { width: edl.width, height: edl.height, fps: edl.fps, duration: edl.duration }, { stills: want, log });
    for (const c of edl.qc.checks) if (c.status !== "pass") warnings.push(`Quality check, ${c.label.toLowerCase()}: ${c.detail}`);
  } catch (e) {
    warnings.push(`Quality check could not run: ${errorMessage(e).slice(0, 200)}`);
  }
  const made = async (f?: string) => (f && (await stat(f).catch(() => null))?.size ? f : undefined);
  const thumb = await made(want.thumb?.out);
  const strip = plan && (await made(plan.out)) ? { file: plan.out, count: plan.count, w: plan.w, h: plan.h } : undefined;
  return { thumb, strip };
}

/** The file if it's there (the analysis proxy only exists for clips analysed in this job). */
const existsOr = (file: string) => (existsSync(file) ? file : null);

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
  const timed = stepTimer(timingsMs, input.onStep);
  // AI viewing from contact sheets of frames (Claude, else Groq vision); FFmpeg's measurements underneath, and alone without it.
  const useVision = visionReady();
  // With Claude set up only its own viewings are reused: a clip Groq viewed (before Claude, or when Claude couldn't
  // answer) is viewed again.
  const claudeFirst = claudeViews();
  // Planning reads text (the moment list, the transcript, the request): Claude, else gpt-oss on Groq.
  const usePlanner = aiReady();
  const run = limiter(config.concurrency);

  // 1. Ingest
  report("ingest", "Reading your clips", 0.02);
  const { assets, warnings: ingestWarnings } = await timed("ingest", () => ingestFiles(input.files, config.concurrency));
  warnings.push(...ingestWarnings);
  input.onFacts?.({ inputSeconds: footageSeconds(assets) });

  // 2. Understand each clip (cached by content hash). Listen first (from the audio, no API, cached): it decides
  //    which viewer each clip gets.
  report("analyze", "Listening to your clips", 0.05);
  const voice = await timed("voice", () => detectVoiceAll(assets, cacheDir, run));
  report("analyze", "Watching your clips", 0.08);
  let analyzed = 0;
  let quotaHit = false;
  const analyses = await timed("analyze", (tick) =>
    Promise.all(
      assets.map((asset) =>
        run(async () => {
          // Vision v2 reads twice as many frames; older vision files are simply read again once. Claude's viewings are
          // kept apart from Groq's.
          const visionCache = (claude: boolean) => path.join(cacheDir, claude ? `analysis-vision-claude-v1-${asset.sha256}.json` : `analysis-vision-v2-${asset.sha256}.json`);
          const heuristicCache = path.join(cacheDir, `analysis-heuristic-${asset.sha256}.json`);
          const cachedIn = async (file: string) => {
            const c = await readJson<CachedAnalysis>(file);
            return c ? fromCache(asset, c) : null;
          };
          let result: ClipAnalysis | null = await cachedIn(useVision ? visionCache(claudeFirst) : heuristicCache);
          if (!result) {
            const proxy = path.join(jobDir, "proxy", `${asset.id}.mp4`);
            await makeProxy(asset, proxy);
            // FFmpeg's measurements (motion, scene cuts, exposure, colour, sound) first: the vision model builds on
            // them, and they stand in for it when it can't answer.
            const measured = await analyzeHeuristic(asset, proxy);
            if (useVision) {
              try {
                result = await analyzeVision(asset, proxy, usage, measured);
                await writeFile(visionCache(/^claude-/.test(result.viewer ?? "")), JSON.stringify(toCache(result)));
              } catch (e) {
                if (/rate.?limit|429|quota/i.test(errorMessage(e))) quotaHit = true;
                warnings.push(`AI viewing failed for ${asset.name}, used basic analysis instead: ${errorMessage(e).slice(0, 200)}`);
              }
            }
            if (!result) {
              result = measured;
              if (!useVision) await writeFile(heuristicCache, JSON.stringify(toCache(result)));
            }
          }
          report("analyze", `Watched ${++analyzed}/${assets.length} clips`, 0.08 + 0.37 * (analyzed / assets.length));
          tick(analyzed, assets.length);
          return result;
        }),
      ),
    ),
  );
  const notices = new Set<Notice>();
  if (!useVision && !usePlanner) {
    warnings.push("No AI key (ANTHROPIC_API_KEY or GROQ_API_KEY): used basic (non-AI) footage analysis and the rule-based editor.");
    notices.add("no_ai");
  } else if (analyses.some((a) => a.source === "heuristic")) notices.add(quotaHit ? "ai_quota" : "ai_failed");

  // 3. Speech: the audio check above decides which clips to transcribe, and keeps talking footage whole (cut at
  //    pauses) when there's no transcript.
  report("transcribe", "Listening for speech", 0.46);
  const speechAssets = assets.filter((a) => a.hasAudio && voice.get(a.id)?.speechLike);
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
    } else {
      // Frames and FFmpeg can't hear: without speech in the audio, nobody talks.
      a.hasSpeech = false;
      for (const s of a.segments) s.hasSpeech = false;
    }
  }
  const spokeWithoutWords = analyses.some((a) => !transcribedIds.has(a.assetId) && a.phrases?.length);
  if (options.captions.enabled && spokeWithoutWords) {
    if (!config.groqKey) {
      warnings.push("No GROQ_API_KEY: captions were skipped.");
      notices.add("no_asr");
    } else if (failed.size) notices.add("asr_failed");
  }

  // A first edit with no look, template or reference (Auto, or just an editing style): the art director picks the
  // treatment (below), so no edit of someone on camera goes out as plain captions.
  const artDirected = !input.revision && options.design === "none" && !options.keepCut && !options.reference && !options.shorts;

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

  // Auto: Claude watches the footage and reads the note, then picks the look, effects, motion, graphics, captions and
  // grade. Without it Auto meant no look and no effects, and the edit looked like the upload.
  if (artDirected) {
    report("analyze", "Choosing the look and effects", 0.46);
    let art: ArtChoice | null = null;
    try {
      art = await artDirect({ options, analyses, talking: options.vibe === "talking", usage });
    } catch (e) {
      console.warn(`[art] AI choice unavailable: ${errorMessage(e)}`);
    }
    // Auto must still select a template when the model is unavailable or chooses no look.
    // Route from the actual clip summaries, moment descriptions and creator note, not a fixed default.
    if (!art || art.look === "none") {
      const subject = [options.note ?? "", ...analyses.flatMap((a) => [a.summary, ...a.segments.map((s) => s.description)])].join(" ");
      const route = chooseAutoSkill(subject, `${options.seed}:${subject}`);
      art = {
        look: route.skill,
        effects: art?.effects ?? {},
        motion: art?.motion ?? "max",
        motionGraphics: art?.motionGraphics ?? "rich",
        captions: art?.captions ?? analyses.some((a) => a.hasSpeech),
        captionStyle: art?.captionStyle,
        grade: art?.grade ?? "none",
        why: art?.why ?? `Chose ${route.skill} for this video's ${route.kind} footage.`,
      };
    }
    options = applyArt(options, art);
    if (art.why) options = { ...options, brief: `${options.brief ? `${options.brief} ` : ""}Treatment: ${art.why}`.slice(0, BRIEF_MAX) };
    preset = presetFor(options);
    console.log(`[art] look=${art.look} motion=${art.motion} graphics=${art.motionGraphics} fx=${FX_KEYS.filter((k) => art.effects[k]).join(",") || "none"} grade=${art.grade} captions=${art.captions}`);
  }

  // "Don't play it safe", "make it engaging", "crazy edit": the creator wants energy, so the motion and graphics go up.
  if (!input.revision && wantsEnergy(options.note)) {
    options = { ...options, animation: "max", ...(options.graphics === "subtle" ? { graphics: "rich" as const } : {}) };
    preset = presetFor(options);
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
    // KivoEdit's AI editor first: Claude makes the change step by step with the timeline tools, then checks the render
    // (engine/agent-tools.ts). When it can't (not set up, an error, a limit hit), the planners below make it as before.
    let restyled: { patch: OptionsPatch; reply: string } | null = null;
    const editorModel = r.instruction && config.aiEditor ? claudeModelFor("edit") : null;
    if (editorModel) {
      // What it's doing goes on the status screen as it works ("Cutting pauses"): a note on its running step.
      let note: Note = () => undefined;
      let at: { stage: Stage; pct: number } = { stage: "plan", pct: 0.49 };
      const onStatus = (m: string) => {
        report(at.stage, m, at.pct);
        note(m);
      };
      const editor = new AiEditor({ model: editorModel, instruction: r.instruction!, part: r.part, previous: r.previous, options, assets, analyses, sources: sourcesOf(assets), usage, onStatus });
      const saveLog = () => writeFile(path.join(jobDir, "agent.json"), JSON.stringify(editor.report(), null, 2)).catch(() => undefined);
      const out = await timed("agent", (_tick, n) => {
        note = n;
        return editor.edit();
      }).catch((e: unknown) => {
        throwIfJobAborted();
        warnings.push(`The AI editor couldn't make the change, so the planner did: ${errorMessage(e).slice(0, 200)}`);
        return null;
      });
      await saveLog();
      if (out?.kind === "none") throw new RevisionNotUnderstood(out.reply);
      if (out?.kind === "restyle") restyled = out;
      if (out?.kind === "edit") {
        const render = (edit: ManualEdit, from: number, to: number) =>
          runManualEdit({
            files: input.files,
            assets,
            previous: r.previous,
            options,
            edit,
            output: input.output,
            jobDir,
            renderCache: input.renderCache,
            // Done once it's checked: a render's own "Done" is left out.
            onProgress: (p) => p.stage !== "done" && input.onProgress?.({ ...p, pct: from + (to - from) * p.pct }),
            onStep: input.onStep,
            onFacts: input.onFacts,
            onPlanned: input.onPlanned,
            maxSeconds: handEditMaxSeconds(r.previous.duration),
          });
        report("plan", "Applying your change", 0.5);
        let done = await render(out.edit, 0.5, 0.92);
        let reply = out.reply;
        // It looks at frames of the render and fixes what it sees, once.
        at = { stage: "render", pct: 0.92 };
        const fix = await timed("agent.review", (_tick, n) => {
          note = n;
          return editor.review(done.output);
        }).catch((e: unknown) => {
          throwIfJobAborted();
          warnings.push(`The AI editor couldn't check the render: ${errorMessage(e).slice(0, 200)}`);
          return null;
        });
        await saveLog();
        if (fix) {
          report("render", "Fixing what it saw", 0.93);
          const first = done;
          done = await render(fix.edit, 0.93, 1);
          reply = fix.reply;
          const firstTimes = Object.fromEntries(Object.entries(first.timingsMs).map(([k, v]) => [`first.${k}`, v]));
          done = { ...done, usage: addUsages(first.usage, done.usage), warnings: [...first.warnings, ...done.warnings], timingsMs: { ...firstTimes, ...done.timingsMs } };
        }
        report("done", "Done", 1);
        const all: Usage = addUsages(usage, done.usage);
        return {
          ...done,
          analyses,
          usage: all,
          costUsd: estimateCost(all),
          timingsMs: { ...timingsMs, ...done.timingsMs },
          warnings: [...warnings, ...done.warnings],
          notices: [...new Set([...notices, ...done.notices])],
          reply,
        };
      }
    }
    if (r.part) {
      // One part of the edit: the AI re-plans those shots and their text, and the rest renders exactly as it was
      // (the hand-edit path), so nothing outside the part moves.
      if (!r.instruction) throw new Error("A change to part of the edit needs a request in words.");
      if (!usePlanner) throw new RevisionNotUnderstood("Changing just a part needs the AI editor, and it isn't connected right now. Clear the selection to change the whole video.");
      const rctx: PlanContext = { assets, analyses, options, preset, beats: null, beatInterval: null, random: seededRandom(options.seed) };
      const planned = await timed("revise", () => planPart(rctx, r.previous, r.instruction!, r.part!, usage)).catch((e: unknown) => {
        if (e instanceof RevisionNotUnderstood) throw e;
        throw new RevisionNotUnderstood("The AI editor couldn't change that part right now. Try again in a minute.", errorMessage(e));
      });
      report("plan", "Changing that part", 0.5);
      const done = await runManualEdit({
        files: input.files,
        assets,
        previous: r.previous,
        options,
        edit: planned.edit,
        output: input.output,
        jobDir,
        renderCache: input.renderCache,
        onProgress: (p) => input.onProgress?.({ ...p, pct: 0.5 + 0.5 * p.pct }),
        onStep: input.onStep,
        onFacts: input.onFacts,
        onPlanned: input.onPlanned,
      });
      const all: Usage = addUsages(usage, done.usage);
      return {
        ...done,
        analyses,
        usage: all,
        costUsd: estimateCost(all),
        timingsMs: { ...timingsMs, ...done.timingsMs },
        warnings: [...warnings, ...done.warnings],
        notices: [...new Set([...notices, ...done.notices])],
        reply: planned.reply,
      };
    }
    // A direct look change (an agent's kivoedit_restyle) brings that look's captions, as asking for it in words does.
    const asked = restyled ? mergePatch(r.patch ?? {}, restyled.patch) : r.patch;
    let patch: OptionsPatch = asked?.design && asked.design !== options.design ? withLook(asked, asked.design, options) : { ...(asked ?? {}) };
    if (r.fix) {
      const f = patchForFix(r.fix, options);
      patch = mergePatch(patch, f.patch);
      reply = f.reply;
    }
    if (restyled) {
      // The AI editor chose the settings; caption size and place and the finishing switches still come from the words.
      patch = mergePatch(quickTweaks(r.instruction!, options).patch, patch);
      // "Make it heavier", "more engaging": the motion goes to the top with the new settings, as on a first edit.
      if (wantsEnergy(r.instruction)) patch = mergePatch(patch, { animation: "max" });
      reply = restyled.reply;
    } else if (r.instruction) {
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
    if (!reply && r.patch) reply = r.patch.aspect && Object.keys(r.patch).length === 1 ? `Switched to ${r.patch.aspect}.` : `Done: ${settingsLabel(r.patch)}.`;
    // A voiceover alone is made in Archive, the style with no one on screen: every other look draws around a person.
    if (patch.design && patch.design !== "archive" && assets.every((a) => a.voice))
      throw new RevisionNotUnderstood("This video is a voiceover alone, so it stays in Archive: the other styles draw around someone on screen. Ask me for any other change.");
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
    const preserveRevisionCut = Boolean(input.revision?.instruction && !revisionMayRecut(input.revision.instruction));
    if (preserveRevisionCut) {
      const previous = input.revision!.previous;
      draft = revisionDraft
        ? { ...revisionDraft, shots: previous.shots, jumpCut: previous.talking }
        : { shots: previous.shots, texts: [], graphics: previous.graphics ?? [], title: previous.title, jumpCut: previous.talking };
      fillers = [];
      planner = revisionDraft ? "ai" : previous.planner;
    } else if (revisionDraft) {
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
  // Meanwhile, crops that follow the speaker in clips wider than the frame (the model on the CPU while B-roll is
  // searched for online).
  const [enhanced] = await Promise.all([
    timed("enhance", () => enhanceEdl(edl, options, warnings)),
    timed("track", () =>
      followSpeakers(edl, assets, { cacheDir, tmpDir: jobDir, proxy: (a) => existsOr(path.join(jobDir, "proxy", `${a.id}.mp4`)) }).catch((e) => {
        warnings.push(`Couldn't follow the speaker: ${errorMessage(e).slice(0, 200)}`);
        return null;
      }),
    ),
  ]);
  if (enhanced.notes.includes("broll_no_source")) notices.add("no_broll_source");
  // Talking edits are as long as what's said (pauses and fillers removed), so a shorter result is expected there.
  if (edl.duration < options.length - 1 && !edl.talking) {
    warnings.push(`Not enough usable footage for ${options.length}s: the video is ${edl.duration.toFixed(1)}s.`);
  }
  await writeFile(path.join(jobDir, "edl.json"), JSON.stringify(edl, null, 2));
  await writeFile(path.join(jobDir, "analysis.json"), JSON.stringify(analyses, null, 2));

  // 6b. The director: on a first edit of someone talking, Claude makes the draft a finished edit in the template's
  //     style with the editing skills, then checks frames of the render and fixes what it sees. Off, unable or failed:
  //     the draft renders as planned.
  const directable = !input.revision && edl.talking && Boolean(edl.words?.length);
  const directorModel = directable && (input.director ?? config.aiDirector) ? claudeModelFor("plan") : null;
  if (directorModel) {
    const directed = await directFirstEdit({ input, model: directorModel, draft: edl, options, assets, analyses, usage, warnings, notices, timingsMs, timed, report, jobDir });
    if (directed) return directed;
  }

  // 7. Render (the editor plays the planned edit live meanwhile)
  await Promise.resolve(input.onPlanned?.(edl, options)).catch((e) => console.warn(`[plan] couldn't share the planned edit: ${errorMessage(e)}`));
  const output = path.resolve(input.output ?? path.join(jobDir, "final.mp4"));
  input.onFacts?.({ outputSeconds: round3(edl.duration), profile: jobProfile(edl) });
  report("render", "Rendering", 0.55);
  const want = await stillsFor(edl, output);
  const rendered = await timed("render", () =>
    renderEdl(
      edl,
      assets,
      edl.words ?? [],
      jobDir,
      output,
      { onStep: within(input.onStep, "render."), onProgress: (f, what) => report("render", what, 0.55 + 0.43 * f) },
      { cache: input.renderCache, qc: { stills: want } },
    ),
  );
  for (const [k, v] of Object.entries(rendered.timings)) timingsMs[`render.${k}`] = v;
  report("render", "Checking the video", 0.99);
  const stills = await timed("qc", () => qualityCheck(edl, output, warnings, want, rendered.qcLog));
  // Saved again with what the render added (the effects it placed, the quality report).
  await writeFile(path.join(jobDir, "edl.json"), JSON.stringify(edl, null, 2));

  const costUsd = estimateCost(usage);
  const result: EditJobResult = { output, jobDir, edl, analyses, timingsMs, usage, costUsd, warnings, notices: [...notices], options, reply, clipHashes: assets.map((a) => a.sha256), stills };
  if (directable && input.director === false && config.aiDirector) result.director = "off";
  await writeFile(
    path.join(jobDir, "report.json"),
    JSON.stringify({ output, options, timingsMs, usage, costUsd, warnings, planner: edl.planner, shots: edl.shots.length }, null, 2),
  );
  report("done", "Done", 1);
  return result;
}

/**
 * KivoEdit's director on a first edit (engine/agent-tools.ts, mode "direct"). Claude edits the planners' draft in the
 * template's style with the editing skills (engine/editor-skills), and the edit renders as a hand edit on the draft.
 * Claude then checks frames of the render and may fix what it sees, which takes one more render. Null when it makes
 * no change or fails: the draft renders then, as without it.
 */
async function directFirstEdit(c: {
  input: EditJobInput;
  model: string;
  draft: EDL;
  options: EditOptions;
  assets: Asset[];
  analyses: ClipAnalysis[];
  usage: Usage;
  warnings: string[];
  notices: Set<Notice>;
  timingsMs: Record<string, number>;
  timed: ReturnType<typeof stepTimer>;
  report: (stage: Stage, message: string, pct: number) => void;
  jobDir: string;
}): Promise<EditJobResult | null> {
  const { input, model, draft, options, assets, analyses, usage, warnings, notices, timingsMs, timed, report, jobDir } = c;
  // What it's doing goes on the status screen as it works ("Studying the style"): a note on its running step.
  let note: Note = () => undefined;
  let at: { stage: Stage; pct: number } = { stage: "plan", pct: 0.54 };
  const onStatus = (m: string) => {
    report(at.stage, m, at.pct);
    note(m);
  };
  const ask = [options.brief, options.note ? `The creator's note: ${options.note}` : ""].filter(Boolean).join(" ");
  const editor = new AiEditor({ mode: "direct", model, instruction: ask, previous: draft, options, assets, analyses, sources: draft.sources ?? sourcesOf(assets), usage, onStatus });
  const saveLog = () => writeFile(path.join(jobDir, "agent.json"), JSON.stringify(editor.report(), null, 2)).catch(() => undefined);
  report("plan", "Directing the edit", 0.54);
  const out = await timed("agent", (_tick, n) => {
    note = n;
    return editor.edit();
  }).catch((e: unknown) => {
    throwIfJobAborted();
    warnings.push(`The director couldn't finish the edit, so the draft was rendered: ${errorMessage(e).slice(0, 200)}`);
    return null;
  });
  await saveLog();
  if (out?.kind !== "edit") return null;
  usage.ai.push(`direct ${model}`);

  const render = (edit: ManualEdit, from: number, to: number) =>
    runManualEdit({
      files: input.files,
      assets,
      previous: draft,
      options,
      edit,
      output: input.output,
      jobDir,
      renderCache: input.renderCache,
      // Done once it's checked: a render's own "Done" is left out.
      onProgress: (p) => p.stage !== "done" && input.onProgress?.({ ...p, pct: from + (to - from) * p.pct }),
      onStep: input.onStep,
      onFacts: input.onFacts,
      onPlanned: input.onPlanned,
      maxSeconds: handEditMaxSeconds(draft.duration),
    });
  // A render that fails leaves the job as it would be without the director: the draft renders (its edl.json is
  // still the one on disk, as a hand edit writes its own only once it's rendered).
  const rendered = await render(out.edit, 0.56, 0.9).catch((e: unknown) => {
    throwIfJobAborted();
    warnings.push(`The director's edit didn't render, so the draft was rendered: ${errorMessage(e).slice(0, 200)}`);
    return null;
  });
  if (!rendered) return null;
  let done: EditJobResult = rendered;
  at = { stage: "render", pct: 0.9 };
  const fix = await timed("agent.review", (_tick, n) => {
    note = n;
    return editor.review(done.output);
  }).catch((e: unknown) => {
    throwIfJobAborted();
    warnings.push(`The director couldn't check the render: ${errorMessage(e).slice(0, 200)}`);
    return null;
  });
  await saveLog();
  let fixed = false;
  if (fix) {
    report("render", "Fixing what it saw", 0.91);
    const first = done;
    const again = await render(fix.edit, 0.91, 1).catch((e: unknown) => {
      throwIfJobAborted();
      warnings.push(`The director's fix didn't render, so its first edit stands: ${errorMessage(e).slice(0, 200)}`);
      return null;
    });
    if (again) {
      fixed = true;
      const firstTimes = Object.fromEntries(Object.entries(first.timingsMs).map(([k, v]) => [`first.${k}`, v]));
      done = { ...again, usage: addUsages(first.usage, again.usage), warnings: [...first.warnings, ...again.warnings], timingsMs: { ...firstTimes, ...again.timingsMs } };
    }
  }

  const all = addUsages(usage, done.usage);
  const director = editor.report();
  // Its note for the creator (what it did) goes with the edit: the app shows it when the edit is ready.
  const said = (fixed ? fix?.reply : null) ?? out.reply;
  const result: EditJobResult = {
    ...done,
    analyses,
    usage: all,
    costUsd: estimateCost(all),
    timingsMs: { ...timingsMs, ...done.timingsMs },
    warnings: [...warnings, ...done.warnings],
    notices: [...new Set([...notices, ...done.notices])],
    reply: said || null,
    director: "made",
  };
  await writeFile(
    path.join(jobDir, "report.json"),
    JSON.stringify(
      {
        output: result.output,
        options: result.options,
        timingsMs: result.timingsMs,
        usage: all,
        costUsd: result.costUsd,
        warnings: result.warnings,
        planner: result.edl.planner,
        director: { model, usd: director.usd, seconds: director.seconds, steps: director.steps.length, skills: director.skills ?? [], fixed, note: said },
        shots: result.edl.shots.length,
      },
      null,
      2,
    ),
  );
  report("done", "Done", 1);
  return result;
}

/* ---------------- shared steps ---------------- */

type Run = <T>(fn: () => Promise<T>) => Promise<T>;

export const sourcesOf = (assets: Asset[]): NonNullable<EDL["sources"]> =>
  assets.map((a) => ({ id: a.id, name: a.name, duration: round3(a.duration), width: a.width, height: a.height, hasAudio: a.hasAudio, fps: round3(a.fps) }));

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
/* ---------------- hand edits (timeline editor / agent timeline ops) ---------------- */

export interface ManualEditInput {
  files: string[];
  /** The version being changed. */
  previous: EDL;
  options: EditOptionsInput;
  edit: ManualEdit;
  output?: string;
  jobDir?: string;
  /** The project's render cache folder (see EditJobInput). */
  renderCache?: string;
  onProgress?: (p: Progress) => void;
  onStep?: EditJobInput["onStep"];
  onFacts?: EditJobInput["onFacts"];
  /** Longest timeline that may be rendered, in seconds (checked after clamping, before anything is rendered). */
  maxSeconds?: number;
  /** The new edit is derived and about to render (see EditJobInput.onPlanned). */
  onPlanned?: EditJobInput["onPlanned"];
  /** The clips, already read (a change to part of the edit reads them while planning it). */
  assets?: Asset[];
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
  const timed = stepTimer(timingsMs, input.onStep);
  const run = limiter(config.concurrency);

  let assets = input.assets;
  if (!assets) {
    report("ingest", "Reading your clips", 0.03);
    assets = (await timed("ingest", () => ingestFiles(input.files, config.concurrency))).assets;
    input.onFacts?.({ inputSeconds: footageSeconds(assets) });
  }

  // The new cut: options, music and shots exactly as arranged, clamped to the clips (engine/derive.ts, which the editor's
  // preview runs too). A new track ("new music", or music turned back on) is picked here: its beat grid comes with it.
  const sources = assets.map((a) => ({ id: a.id, duration: a.duration, hasAudio: a.hasAudio }));
  const picked = musicWanted(prev, edit) ? pickForEdit(await loadTracks(config.musicDir), prev, options, edit) : undefined;
  const cut = deriveCut(prev, options, edit, sources, picked);
  options = cut.options;
  if (cut.musicMissing) {
    notices.add("no_music_library");
    warnings.push("Music library is empty: no track to add.");
  }
  const duration = cut.duration;
  if (input.maxSeconds && duration > input.maxSeconds + 0.5) throw new TimelineTooLong(duration, input.maxSeconds);

  // Transcripts for the clips whose sound is heard (cache first; transcribed once if captions are on).
  report("transcribe", "Loading captions", 0.12);
  const analyses: Array<Pick<ClipAnalysis, "assetId" | "words">> = assets.map((a) => ({ assetId: a.id, words: [] }));
  const heardIds = new Set(heardSources(cut, sources).map((a) => a.id));
  const heard = assets.filter((a) => heardIds.has(a.id));
  const { voice, transcribed } = await timed("transcribe", async () => {
    const voice = options.captions.enabled ? await detectVoiceAll(heard, cacheDir, run) : new Map<string, VoiceResult>();
    const needWords = heard.filter((a) => existsSync(path.join(cacheDir, `words-${a.sha256}.json`)) || (options.captions.enabled && voice.get(a.id)?.speechLike));
    const { transcribed } = await transcribeAll(needWords, analyses, cacheDir, jobDir, usage, warnings, run);
    return { voice, transcribed };
  });
  if (options.captions.enabled && heard.some((a) => voice.get(a.id)?.speechLike && !transcribed.has(a.id))) {
    notices.add(config.groqKey ? "asr_failed" : "no_asr");
  }

  const edl = deriveEdl(prev, cut, edit, { sources: sourcesOf(assets), analyses, emojis: emojiAvailable() });
  // Shots the speaker-following hasn't looked at yet (footage the edit added, or every shot after a format change).
  await timed("track", () =>
    followSpeakers(edl, assets, { cacheDir, tmpDir: jobDir, redo: (s) => !tracked(s) }).catch((e) => warnings.push(`Couldn't follow the speaker: ${errorMessage(e).slice(0, 200)}`)),
  );
  // B-roll turned on: search for footage again (the derive step only re-times footage the edit already had).
  if (edl.talking && edit.finish?.broll === true) {
    edl.broll = prev.broll;
    const enhanced = await timed("enhance", () => enhanceEdl(edl, options, warnings, { fetch: true }));
    if (enhanced.notes.includes("broll_no_source")) notices.add("no_broll_source");
  }
  await Promise.resolve(input.onPlanned?.(edl, options)).catch((e) => console.warn(`[edit] couldn't share the new edit: ${errorMessage(e)}`));

  const output = path.resolve(input.output ?? path.join(jobDir, "final.mp4"));
  input.onFacts?.({ outputSeconds: round3(edl.duration), profile: jobProfile(edl) });
  report("render", "Rendering", 0.2);
  const want = await stillsFor(edl, output);
  const rendered = await timed("render", () =>
    renderEdl(
      edl,
      assets,
      edl.words ?? [],
      jobDir,
      output,
      { onStep: within(input.onStep, "render."), onProgress: (f, what) => report("render", what, 0.2 + 0.79 * f) },
      { cache: input.renderCache, qc: { stills: want } },
    ),
  );
  for (const [k, v] of Object.entries(rendered.timings)) timingsMs[`render.${k}`] = v;
  report("render", "Checking the video", 0.99);
  const stills = await timed("qc", () => qualityCheck(edl, output, warnings, want, rendered.qcLog));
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
    stills,
  };
}

/** The creator asked for a high-energy edit in their own words. */
export const wantsEnergy = (note?: string) =>
  Boolean(note && /\b(?:do ?n[’']?t|never) play(?:ing)? (?:it )?safe|\bengag(?:e|ing)\b|\b(?:crazy|insane|viral|hype|wild|aggressive|energetic|high[- ]energy|fast[- ]paced|heavy|intense|explosive|mr ?beast|go all out|max(?:imum)?)\b/i.test(note));
