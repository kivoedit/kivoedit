import { mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { and, asc, eq, inArray, sql as dsql } from "drizzle-orm";
import { downloadLink, ImportError, parseVideoLink } from "@/lib/importer";
import { db } from "@/db";
import { assets, jobs, messages, projects, user, versions, type Job } from "@/db/schema";
import { partRequest } from "@/engine/part";
import { settingsLabel } from "@/engine/plan-revise";
import { abortReason, withJobSignal } from "@/engine/abort";
import { withAiTier } from "@/engine/ai";
import { config as engineConfig } from "@/engine/config";
import { ffmpeg, probe, probeVoice } from "@/engine/ffmpeg";
import { estimateCost, RevisionNotUnderstood, runEdit, runManualEdit, TimelineTooLong, type EditJobResult, type Notice } from "@/engine/pipeline";
import { qcNote, stripFilter, stripPlan } from "@/engine/qc";
import { analyzeReference, applyReference } from "@/engine/reference";
import { EditOptionsSchema, handEditMaxSeconds, newUsage, type EDL, type EditOptions, type ManualEdit } from "@/engine/types";
import { errorMessage, limiter } from "@/engine/util";
import { alert, reportError } from "@/lib/alert";
import { sendReadyEmail } from "@/lib/email";
import { stoppedMessage } from "@/lib/job-stop";
import { newId } from "@/lib/id";
import { BACKGROUND_JOBS, BACKGROUND_PRIORITY, enqueueJob, finishJob, type GeneratePayload, type RevisePayload } from "@/lib/jobs";
import { rememberClips } from "./clip-facts";
import { JobRecord } from "./job-record";
import { needsProxies, runProxies } from "./proxies";
import { chatUsedNote, directorUsedNote, type Plan } from "@/lib/plans";
import { clearProjectScratch, dropKeptClips, freeDiskBytes, rememberProjectClips, sweepWorkerDisk, trimRenderCaches } from "@/lib/retention";
import { isLocalStorage, localPath, storage } from "@/lib/storage";
import { chargeChat, chargeDirected, quota, settleJob, userPlan } from "@/lib/usage";

/** An error whose message is safe and useful to show the user. */
class UserError extends Error {}

/** How long one job may run before it is stopped (JOB_DEADLINE_MIN, default 60): a stuck FFmpeg, AI call or transfer can't hold the worker forever. */
export const jobDeadlineMs = () => {
  const n = Number(process.env.JOB_DEADLINE_MIN);
  return (process.env.JOB_DEADLINE_MIN && Number.isFinite(n) && n > 0 ? n : 60) * 60_000;
};

const gb = (bytes: number) => (bytes / 1024 ** 3).toFixed(1);

const DEV = process.env.NODE_ENV !== "production";

/**
 * What the user should know about how this version was made, in plain words. In development the notes also say
 * which key or library is missing, so a missing setup never looks like a broken editor.
 */
export function noticeText(notices: Notice[]): string {
  const has = (n: Notice) => notices.includes(n);
  const out: string[] = [];
  if (has("no_asr"))
    out.push(
      "No captions this time: speech recognition isn't connected yet." +
        (DEV ? " (Setup: add GROQ_API_KEY to .env — free key at console.groq.com/keys — and restart the worker.)" : ""),
    );
  else if (has("asr_failed")) out.push("I couldn't transcribe the speech this time, so there are no captions. Tap “Captions on” to try again.");
  if (has("no_ai"))
    out.push(
      DEV
        ? "The AI editor isn't connected, so this edit used KivoEdit's basic rules (no AI hooks or smart shot picks). (Setup: run npm run setup -- --ai to add ANTHROPIC_API_KEY (console.anthropic.com) and GROQ_API_KEY (console.groq.com/keys), then restart the worker.)"
        : "This version was made with KivoEdit's basic editor.",
    );
  else if (has("ai_quota"))
    out.push(
      DEV
        ? "The AI hit its usage limit, so this edit used KivoEdit's basic editor. (Setup: check the Claude key's rate limits and credit at console.anthropic.com, and Groq's tier at console.groq.com/settings/billing; its free tier has low per-minute limits.)"
        : "The AI is very busy right now, so I used KivoEdit's basic editor for this one. Ask for a new take in a few minutes.",
    );
  else if (has("ai_failed")) out.push("The AI had trouble with this one, so I used KivoEdit's basic editor. Ask for a new take to try again.");
  if (has("speech_from_audio") && (has("no_asr") || has("asr_failed"))) out.push("I kept your speech whole and cut out the pauses.");
  if (has("no_music_library") && DEV) out.push("(Setup: the music library is empty, so your clips keep their own sound. Add licensed tracks to assets/music — see docs/COSTS.md.)");
  if (has("no_broll_source") && DEV) out.push("(Setup: B-roll is on but no stock source is connected. Add PEXELS_API_KEY or PIXABAY_API_KEY to .env (both free), or point BROLL_DIR at a folder of clips — see docs/APIS.md.)");
  return out.join("\n\n");
}

/**
 * One small frame per shot, side by side, so the timeline shows real thumbnails. The quality check usually made it
 * already (same decode); this is the fallback.
 */
async function makeStrip(edl: EDL, video: string, out: string): Promise<{ count: number; w: number; h: number } | null> {
  const plan = stripPlan(edl);
  if (!plan) return null;
  try {
    await ffmpeg(["-i", video, "-an", "-vf", `fps=10,${stripFilter(plan)}`, "-frames:v", "1", "-q:v", "5", "-update", "1", out]);
    return { count: plan.count, w: plan.w, h: plan.h };
  } catch {
    return null;
  }
}

const workRoot = () => path.join(engineConfig.workDir, "work");
/** Renders kept between a project's versions (mattes): deleted with the project, swept by age (lib/retention.ts). */
const renderCacheOf = (projectId: string) => path.join(workRoot(), projectId, "cache");

async function say(projectId: string, text: string, extra: { versionId?: string; jobId?: string } = {}) {
  await db.insert(messages).values({ id: newId("m"), projectId, role: "assistant", text, ...extra });
}

/**
 * Make sure the worker's disk has `bytes` free, sweeping old files once if it hasn't; otherwise the job fails (and is
 * refunded) before a download can fill the disk.
 */
async function ensureDiskRoom(bytes: number, job: Job): Promise<void> {
  if ((await freeDiskBytes()) >= bytes) return;
  await sweepWorkerDisk().catch((e) => console.error("[disk] sweep failed:", e instanceof Error ? e.message : e));
  if ((await freeDiskBytes()) < bytes) {
    const n = await dropKeptClips(bytes).catch((e) => (console.error("[disk] dropping kept clips failed:", e instanceof Error ? e.message : e), 0));
    if (n) console.log(`[disk] removed the kept clips of ${n} idle project${n === 1 ? "" : "s"} to make room`);
  }
  const free = await freeDiskBytes();
  if (free >= bytes) return;
  alert("disk-full", `Job ${job.id} needs ${gb(bytes)} GB on the worker disk but only ${gb(free)} GB is free after cleanup.`);
  throw new UserError("KivoEdit is very busy right now and couldn't make room for these clips. You weren't charged. Please try again in a few minutes.");
}

const footageError = (seconds: number, plan: Plan) =>
  new UserError(
    `These clips are ${(seconds / 60).toFixed(1)} min long. The ${plan.name} plan allows up to ${plan.maxFootageMinutes} min of footage per video — remove some clips or upgrade.`,
  );

/**
 * Local file paths for the project's clips, in upload order (the order defines asset ids a1, a2, …).
 * Linked videos are downloaded first (SSRF-safe) and stored like uploads. With `plan`, the footage length is checked
 * against the plan through short-lived links before any upload is downloaded.
 */
async function sourceFiles(job: Job, rec: JobRecord, plan: Plan | null): Promise<{ files: string[]; notes: string[] }> {
  const projectId = job.projectId;
  const rows = await db
    .select()
    .from(assets)
    .where(and(eq(assets.projectId, projectId), inArray(assets.status, ["uploaded", "pending"])))
    .orderBy(asc(assets.position));
  const notes: string[] = [];

  for (const a of rows.filter((r) => r.source === "url" && r.status === "pending" && r.sourceUrl)) {
    const tmp = path.join(workRoot(), projectId, "src", path.basename(a.key));
    rec.say("ingest", `Downloading ${a.name}`, 0.01);
    await ensureDiskRoom(5 * 1024 ** 3, job);
    try {
      const { size } = await rec.time("import", (tick) =>
        downloadLink(parseVideoLink(a.sourceUrl!), tmp, {
          maxBytes: 4 * 1024 ** 3,
          onProgress: (bytes, total) => {
            const mb = (n: number) => Math.round(n / 1024 ** 2);
            if (total) tick(mb(bytes), mb(total));
            const pct = total ? ` (${Math.round((bytes / total) * 100)}%)` : ` (${mb(bytes)} MB)`;
            rec.say("ingest", `Downloading ${a.name}${pct}`, 0.02);
          },
        }),
      );
      await storage.putFile(a.key, tmp, "video/mp4");
      await db.update(assets).set({ status: "uploaded", size }).where(eq(assets.id, a.id));
      a.status = "uploaded";
      a.size = size;
    } catch (e) {
      const msg = e instanceof ImportError ? e.message : "Couldn't download this link.";
      console.error(`[job ${job.id}] link ${a.sourceUrl}: ${e instanceof Error ? e.message : e}`);
      notes.push(`${a.name}: ${msg}`);
      await db.update(assets).set({ status: "failed", error: msg }).where(eq(assets.id, a.id));
      a.status = "failed";
    }
  }

  const usable = rows.filter((r) => r.status === "uploaded");
  if (!usable.length) throw new UserError(notes.length ? `Couldn't get your video:\n${notes.join("\n")}` : "No uploaded clips found for this video.");
  if (isLocalStorage()) return { files: usable.map((a) => localPath(a.key)), notes };

  const local = (a: (typeof usable)[number]) => path.join(workRoot(), projectId, "src", path.basename(a.key));
  const missing: typeof usable = [];
  for (const a of usable) {
    const have = await stat(local(a)).catch(() => null);
    if (!have || have.size !== a.size) missing.push(a);
  }
  if (plan && missing.length) {
    // ffprobe reads only the headers it needs through a signed link, so an over-limit upload never reaches the disk.
    // A clip whose length can't be read this way counts as 0 here and is checked again after the download.
    let seconds = 0;
    for (const a of usable) {
      const src = missing.includes(a) ? await storage.presignGet(a.key, { expiresSec: 900 }) : local(a);
      seconds += (await probe(src, { remote: missing.includes(a) }).catch(() => null))?.duration ?? 0;
    }
    if (seconds > plan.maxFootageMinutes * 60 + 5) throw footageError(seconds, plan);
  }
  const needed = missing.reduce((sum, a) => sum + a.size, 0);
  // Room for the download plus the renders that follow it.
  if (needed) await ensureDiskRoom(needed + 3 * 1024 ** 3, job);
  // Clips kept from the project's last job are used as they are; the rest download three at a time.
  if (missing.length) {
    const t0 = performance.now();
    const three = limiter(3);
    rec.say("ingest", missing.length > 1 ? `Getting your ${missing.length} clips ready` : "Getting your clip ready", 0.01);
    await rec.time("fetch", (tick) => {
      let got = 0;
      tick(0, missing.length);
      return Promise.all(missing.map((a) => three(() => storage.getToFile(a.key, local(a)).then(() => tick(++got, missing.length)))));
    });
    console.log(`[job ${job.id}] downloaded ${missing.length} of ${usable.length} clips (${Math.round(needed / 1024 ** 2)} MB) in ${((performance.now() - t0) / 1000).toFixed(1)}s`);
  }
  return { files: usable.map(local), notes };
}

async function enforceFootageLimit(files: string[], plan: Plan) {
  let total = 0;
  // A voiceover has no picture for probe to read: its sound's length counts instead.
  for (const f of files) total += (await probe(f).catch(() => null))?.duration ?? (await probeVoice(f).catch(() => null))?.duration ?? 0;
  if (total > plan.maxFootageMinutes * 60 + 5) throw footageError(total, plan);
}

async function saveVersion(job: Job, result: EditJobResult, kind: string, parentId: string | null, instruction: string | null) {
  const versionId = newId("v");
  const base = `u/${job.userId}/p/${job.projectId}/v/${versionId}`;
  let thumb = result.stills?.thumb;
  if (!thumb) {
    thumb = path.join(path.dirname(result.output), `${versionId}.jpg`);
    await ffmpeg(["-ss", String(Math.min(1, result.edl.duration / 3)), "-i", result.output, "-frames:v", "1", "-vf", "scale=360:-2", "-q:v", "4", "-update", "1", thumb]);
  }
  await storage.putFile(`${base}.mp4`, result.output, "video/mp4");
  await storage.putFile(`${base}.jpg`, thumb, "image/jpeg");
  let strip = result.stills?.strip ?? null;
  if (!strip) {
    const file = path.join(path.dirname(result.output), `${versionId}.strip.jpg`);
    const made = await makeStrip(result.edl, result.output, file);
    strip = made && { ...made, file };
  }
  if (strip?.count) {
    await storage.putFile(`${base}.strip.jpg`, strip.file, "image/jpeg");
    result.edl.strip = { key: `${base}.strip.jpg`, count: strip.count, w: strip.w, h: strip.h };
  }

  // What the editor's live preview needs from this job: each clip's facts and words, and the B-roll footage it plays.
  await rememberClips(job, result).catch((e) => console.error(`[job ${job.id}] couldn't record clip facts: ${e instanceof Error ? e.message : e}`));

  const [{ n } = { n: 0 }] = await db
    .select({ n: dsql<number>`coalesce(max(${versions.number}), 0)::int` })
    .from(versions)
    .where(eq(versions.projectId, job.projectId));
  await db.insert(versions).values({
    id: versionId,
    projectId: job.projectId,
    number: n + 1,
    parentId,
    kind,
    instruction,
    options: result.options,
    edl: result.edl,
    outputKey: `${base}.mp4`,
    thumbKey: `${base}.jpg`,
    duration: result.edl.duration,
    planner: result.edl.planner,
    costUsd: result.costUsd,
  });
  await rm(result.jobDir, { recursive: true, force: true }).catch(() => undefined);
  // So deleting the project later also deletes its clips' cached analyses, and the B-roll it uses stays cached.
  await rememberProjectClips(job.projectId, result.clipHashes, (result.edl.broll ?? []).map((b) => b.file).filter((f): f is string => Boolean(f))).catch((e) =>
    console.error(`[job ${job.id}] couldn't record clip hashes: ${e instanceof Error ? e.message : e}`),
  );
  return { versionId, thumbKey: `${base}.jpg` };
}

function logResult(job: Job, r: EditJobResult) {
  const t = Object.entries(r.timingsMs)
    .map(([k, v]) => `${k}=${(v / 1000).toFixed(1)}s`)
    .join(" ");
  console.log(`[job ${job.id}] ${r.edl.duration.toFixed(1)}s video, ${r.edl.shots.length} shots, planner=${r.edl.planner}, cost=$${r.costUsd.toFixed(4)} ${t}`);
  for (const w of r.warnings) console.log(`[job ${job.id}]   note: ${w}`);
}

/**
 * "Edit like this video": fetch the user's reference, study how it is edited and apply that style to the options.
 * A reference that can't be read never fails the edit: it goes ahead in KivoEdit's own style and the chat says so.
 */
async function studyReference(job: Job, rec: JobRecord, ref: NonNullable<GeneratePayload["reference"]>, options: EditOptions): Promise<{ options: EditOptions; note: string; costUsd: number }> {
  rec.say("analyze", "Studying your reference video", 0.01);
  const dir = path.join(workRoot(), job.projectId, "reference");
  await mkdir(dir, { recursive: true });
  try {
    let file: string;
    if (ref.key) {
      file = isLocalStorage() ? localPath(ref.key) : path.join(dir, path.basename(ref.key));
      if (!isLocalStorage()) await storage.getToFile(ref.key, file);
    } else {
      file = path.join(dir, "reference.mp4");
      await downloadLink(parseVideoLink(ref.url!), file, { maxBytes: 1024 ** 3 });
    }
    const usage = newUsage();
    const { style, warnings } = await analyzeReference(file, { dir: path.join(dir, "study"), usage });
    for (const w of warnings) console.log(`[job ${job.id}]   reference: ${w}`);
    const styled = EditOptionsSchema.parse(applyReference(options, style, ref.name, ref.locks));
    console.log(`[job ${job.id}] reference read by ${style.source}: ${styled.reference?.summary}`);
    return { options: styled, note: `Edited like your reference video: ${styled.reference?.summary}.`, costUsd: estimateCost(usage) };
  } catch (e) {
    console.error(`[job ${job.id}] reference failed: ${errorMessage(e)}`);
    const why = e instanceof ImportError ? ` (${e.message})` : "";
    return { options, note: `I couldn't read your reference video${why}, so this edit uses KivoEdit's own style. Try another file or link for the next one.`, costUsd: 0 };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function runGenerate(job: Job, rec: JobRecord) {
  const payload = job.payload as GeneratePayload;
  const plan = await userPlan(job.userId);
  const { files, notes } = await sourceFiles(job, rec, plan);
  await enforceFootageLimit(files, plan);
  // The reference's style becomes the options every take starts from.
  const ref = payload.reference;
  const studied = ref ? await rec.time("reference", () => studyReference(job, rec, ref, payload.options)) : null;
  const startOptions = studied?.options ?? payload.options;
  const created: string[] = [];
  let firstThumb: string | null = null;
  let shortNote: string | null = null;
  let qcLine: string | null = null;

  let failedTakes = 0;
  let firstOptions: EditOptions | null = null;
  /** What the director did on the first take, in its words (null when the planners made the edit alone). */
  let directorNote: string | null = null;
  /** Takes the director would have made, made without it: the plan's allowance was used. */
  let directorOff = 0;
  const notices = new Set<Notice>();
  const shorts = startOptions.shorts;
  // Shorts from one long video: each one avoids the footage the earlier ones used.
  const used: EditOptions["exclude"] = [];
  for (let i = 0; i < payload.variations; i++) {
    const base: EditOptions = { ...startOptions, seed: startOptions.seed + i * 101 };
    const options: EditOptions = shorts ? { ...base, exclude: [...base.exclude, ...used] } : base;
    const span: [number, number] = [i / payload.variations, (i + 1) / payload.variations];
    rec.take = i;
    // KivoEdit's AI director makes the edit while the plan's allowance lasts (lib/plans.ts directedEdits); past it, the
    // planners make it alone. Asked before every take: an earlier take, or another job, may have used the last one.
    const directorLeft = (await quota(job.userId)).directed.remaining > 0;
    let result: EditJobResult;
    try {
      result = await runEdit({
        files,
        options,
        jobDir: path.join(workRoot(), job.projectId, "jobs", `${job.id}-${i}`),
        renderCache: renderCacheOf(job.projectId),
        onProgress: rec.progress(span),
        onStep: rec.step,
        onFacts: rec.facts,
        // Unset: AI_DIRECTOR decides. False: the plan's allowance is used.
        director: directorLeft ? undefined : false,
      });
    } catch (e) {
      // The first take failing fails the job; a later take failing keeps the finished ones (and refunds the rest).
      if (!created.length) throw e;
      console.error(`[job ${job.id}] take ${i + 1} failed: ${e instanceof Error ? e.message : e}`);
      failedTakes = payload.variations - i;
      break;
    }
    logResult(job, result);
    if (shorts) for (const s of result.edl.shots) used.push({ assetId: s.assetId, start: s.in, end: s.out });
    for (const n of result.notices) notices.add(n);
    if (result.edl.duration < result.options.length - 1 && !result.edl.talking) {
      shortNote = `There was only enough usable footage for ${Math.round(result.edl.duration)}s (you asked for ${result.options.length}s) — add more clips for a longer video.`;
    }
    if (i === 0) {
      qcLine = qcNote(result.edl.qc);
      // Studying the reference is part of the first take's cost.
      if (studied) result.costUsd += studied.costUsd;
      firstOptions = result.options;
      directorNote = result.reply;
    }
    const { versionId, thumbKey } = await rec.time("save", () => saveVersion(job, result, i === 0 ? "generate" : "variation", null, null));
    created.push(versionId);
    firstThumb ??= thumbKey;
    // A video the director made counts against the allowance once it's saved. Counting it must never fail the job.
    if (result.director === "made") await chargeDirected(job.userId, job.projectId, job.id).catch((e) => console.error(`[job ${job.id}] couldn't count the director's video: ${errorMessage(e)}`));
    else if (result.director === "off") directorOff++;
  }
  const allowance = directorOff ? await quota(job.userId) : null;

  if (failedTakes) await settleJob(job.userId, job.projectId, job.id, created.length, "takes failed");
  await db
    .update(projects)
    .set({ status: "ready", currentVersionId: created[0], thumbKey: firstThumb, error: null, updatedAt: new Date(), ...(firstOptions ? { options: firstOptions } : {}) })
    .where(eq(projects.id, job.projectId));
  // Preview copies for the editor, in the background: anything anyone asks for next runs first.
  if (await needsProxies(job.projectId)) {
    await enqueueJob({ projectId: job.projectId, userId: job.userId, type: "proxy", payload: { reason: "first-edit" }, priority: BACKGROUND_PRIORITY }).catch((e) =>
      console.error(`[job ${job.id}] couldn't queue preview copies: ${e instanceof Error ? e.message : e}`),
    );
  }
  await say(
    job.projectId,
    (shorts && created.length > 1
      ? `Your ${created.length} Shorts are ready, each a different moment of your video. Switch between them above the player, then ask me for changes to the one on screen.`
      : created.length > 1
      ? `Your ${created.length} versions are ready. Pick one, then ask me for changes — like “make it 20 seconds”, “more zooms” or “add a hook at the start”.`
      : directorNote
      ? `Your edit is ready. ${directorNote}\n\nAsk me for changes — like “make it 20 seconds”, “more zooms” or “add a hook at the start”.`
      : "Your edit is ready. Ask me for changes — like “make it 20 seconds”, “more zooms” or “add a hook at the start”.") +
      (studied ? `\n\n${studied.note}` : "") +
      (allowance ? `\n\n${directorUsedNote({ plan: allowance.plan, trial: allowance.trial, limit: allowance.directed.limit, resets: allowance.resets }, directorOff, created.length)}` : "") +
      (shortNote ? `\n\n${shortNote}` : "") +
      (qcLine ? `\n\n${qcLine}` : "") +
      (failedTakes ? `\n\n${failedTakes} take${failedTakes > 1 ? "s" : ""} didn't finish — you weren't charged for ${failedTakes > 1 ? "them" : "it"}.` : "") +
      (notes.length ? `\n\nHeads up — I skipped: ${notes.join("; ")}` : "") +
      (notices.size ? `\n\n${noticeText([...notices])}` : ""),
    { versionId: created[0], jobId: job.id },
  );
}

/**
 * Quick changes that don't need a new cut (captions on/off, a new format) are applied to the version as it is,
 * so anything the user arranged by hand in the timeline survives.
 */
function asHandEdit(payload: RevisePayload): { edit: ManualEdit; reply: string } | null {
  if (payload.edit) return { edit: payload.edit, reply: "" };
  if (payload.instruction) return null;
  if (payload.fix === "captions_on" || payload.fix === "captions_off") {
    const on = payload.fix === "captions_on";
    return { edit: { captions: { enabled: on } }, reply: on ? "Captions are on." : "Captions are off." };
  }
  const p = payload.patch;
  if (!payload.fix && p?.aspect && Object.keys(p).length === 1) return { edit: { aspect: p.aspect }, reply: `Switched to ${p.aspect}.` };
  return null;
}

/** The editor plays a change as planned while it renders (lib/projects.ts: projectDetail, job.planned). */
const sharePlanned = (jobId: string) => (edl: EDL, options: EditOptions) => db.update(jobs).set({ preview: { edl, options } }).where(eq(jobs.id, jobId)).then(() => undefined);

async function runRevise(job: Job, rec: JobRecord) {
  const payload = job.payload as RevisePayload;
  // A request in words while the plan's AI chat changes are used (another change used the last one after this one was
  // queued): answered in the chat, nothing charged, no AI asked.
  if (payload.instruction) {
    const q = await quota(job.userId);
    if (q.chat.remaining < 1) {
      await settleJob(job.userId, job.projectId, job.id, 0, "chat changes used");
      await say(job.projectId, chatUsedNote({ plan: q.plan, trial: q.trial, limit: q.chat.limit, resets: q.resets }), { jobId: job.id });
      await db.update(projects).set({ status: "ready", updatedAt: new Date() }).where(eq(projects.id, job.projectId));
      return;
    }
  }
  const [base] = await db.select().from(versions).where(eq(versions.id, payload.baseVersionId));
  if (!base) throw new UserError("The version you were editing no longer exists.");
  const { files } = await sourceFiles(job, rec, null);
  // Output follows the plan the user has now (upgraded → 1080p, no watermark on the next change).
  const plan = await userPlan(job.userId);
  const baseOptions: EditOptions = { ...(base.options as EditOptions), resolution: plan.resolution, watermark: plan.watermark };

  let result: EditJobResult;
  const hand = asHandEdit(payload);
  try {
    result = hand
      ? await runManualEdit({
          files,
          previous: base.edl as EDL,
          options: baseOptions,
          edit: hand.edit,
          jobDir: path.join(workRoot(), job.projectId, "jobs", job.id),
          renderCache: renderCacheOf(job.projectId),
          onProgress: rec.progress(),
          onStep: rec.step,
          onFacts: rec.facts,
          // Same cap as startRevision (lib/actions.ts), checked again on the clamped result before anything renders.
          maxSeconds: handEditMaxSeconds(base.duration),
          onPlanned: sharePlanned(job.id),
        })
      : await runEdit({
          files,
          options: baseOptions,
          revision: { previous: base.edl as EDL, instruction: payload.instruction, fix: payload.fix, patch: payload.patch, part: payload.part },
          jobDir: path.join(workRoot(), job.projectId, "jobs", job.id),
          renderCache: renderCacheOf(job.projectId),
          onProgress: rec.progress(),
          onStep: rec.step,
          onFacts: rec.facts,
          onPlanned: sharePlanned(job.id),
        });
    if (hand?.reply) result.reply = hand.reply;
  } catch (e) {
    if (e instanceof RevisionNotUnderstood) {
      // Not a failure: answer in the chat, charge nothing. (If the AI broke, that's worth knowing in the logs.)
      if (e.detail) console.warn(`[job ${job.id}] AI revision failed: ${e.detail.slice(0, 500)}`);
      await settleJob(job.userId, job.projectId, job.id, 0, "not understood");
      await say(job.projectId, e.message, { jobId: job.id });
      await db.update(projects).set({ status: "ready", updatedAt: new Date() }).where(eq(projects.id, job.projectId));
      return;
    }
    throw e;
  }
  logResult(job, result);
  const manual = Boolean(payload.edit);
  const kind = manual ? "manual" : payload.instruction ? "prompt" : "fix";
  const label = manual
    ? (payload.edit?.summary ?? "Timeline edit")
    : payload.part && payload.instruction
      ? partRequest(payload.part, payload.instruction)
      : (payload.instruction ?? payload.fix ?? (payload.patch ? (payload.patch.aspect && Object.keys(payload.patch).length === 1 ? `format ${payload.patch.aspect}` : settingsLabel(payload.patch)) : null));
  const { versionId } = await rec.time("save", () => saveVersion(job, result, kind, base.id, label));
  await db
    .update(projects)
    .set({
      status: "ready",
      currentVersionId: versionId,
      options: result.options,
      // Hand edits in the timeline are free and unlimited; AI changes and quick fixes count.
      ...(manual ? {} : { revisionsUsed: dsql`${projects.revisionsUsed} + 1` }),
      error: null,
      updatedAt: new Date(),
    })
    .where(eq(projects.id, job.projectId));
  const short = !hand && !result.edl.talking && result.edl.duration < result.options.length - 1 ? ` (There's only enough usable footage for ${Math.round(result.edl.duration)}s.)` : "";
  const notes = result.notices.length ? `\n\n${noticeText(result.notices)}` : "";
  const qcLine = qcNote(result.edl.qc);
  // A request in words that made a version uses one of the plan's AI chat changes, once it's saved; the change that
  // uses the last one says so. Counting it must never fail the change.
  let chatNote = "";
  if (payload.instruction) {
    try {
      await chargeChat(job.userId, job.projectId, job.id);
      const q = await quota(job.userId);
      if (q.chat.remaining === 0) chatNote = `\n\n${chatUsedNote({ plan: q.plan, trial: q.trial, limit: q.chat.limit, resets: q.resets }, { last: true })}`;
    } catch (e) {
      console.error(`[job ${job.id}] couldn't count the AI chat change: ${errorMessage(e)}`);
    }
  }
  await say(job.projectId, (result.reply ?? "Done.") + short + (qcLine ? `\n\n${qcLine}` : "") + notes + chatNote, { versionId, jobId: job.id });
}

/** The job ran past its deadline (or the worker is shutting down) and was stopped. */
class JobStopped extends Error {}
/** The person pressed Stop in the editor (lib/job-stop.ts). */
class JobCanceled extends Error {}
/** How often a running job checks whether its owner pressed Stop. */
const STOP_POLL_MS = 1000;

export async function processJob(job: Job) {
  const started = Date.now();
  console.log(`[job ${job.id}] ${job.type} for project ${job.projectId} (attempt ${job.attempts})`);
  if (job.type === "proxy") return processBackground(job, started);
  await db.update(projects).set({ status: "processing", updatedAt: new Date() }).where(eq(projects.id, job.projectId));
  await mkdir(workRoot(), { recursive: true });
  // Everything the job starts (FFmpeg, AI calls, downloads, uploads) stops at the deadline (engine/abort.ts).
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(new JobStopped(`ran past its ${Math.round(jobDeadlineMs() / 60_000)} min deadline`)), jobDeadlineMs());
  // Stop, when its owner asks: everything the job started stops the same way, within a few seconds.
  const stopPoll = setInterval(() => {
    void db
      .select({ at: jobs.stopRequestedAt })
      .from(jobs)
      .where(eq(jobs.id, job.id))
      .then(([r]) => {
        if (r?.at && !deadline.signal.aborted) deadline.abort(new JobCanceled("stopped by the user"));
      })
      .catch(() => undefined);
  }, STOP_POLL_MS);
  // Its steps and progress for the status screen, written as it goes; the last of them before it is marked done or failed.
  const rec = new JobRecord(job.id);
  try {
    await withJobSignal(deadline.signal, async () => {
      // Pro plans new edits with the stronger Claude model; chat changes use it on every plan (engine/ai.ts).
      const tier = (await userPlan(job.userId)).id === "pro" ? "pro" : "standard";
      await withAiTier(tier, async () => {
        if (job.type === "generate") await runGenerate(job, rec);
        else if (job.type === "revise") await runRevise(job, rec);
        else throw new Error(`Unknown job type ${job.type}`);
      });
    });
    await rec.close();
    await finishJob(job.id, "done");
    console.log(`[job ${job.id}] done in ${((Date.now() - started) / 1000).toFixed(1)}s`);
    await emailIfAway(job, started).catch((e) => console.error(`[job ${job.id}] ready email failed: ${e instanceof Error ? e.message : e}`));
  } catch (e) {
    const stopped = deadline.signal.aborted;
    const canceled = stopped && deadline.signal.reason instanceof JobCanceled;
    const internal = (stopped ? `stopped: ${abortReason(deadline.signal)}; ` : "") + (e instanceof Error ? e.message : String(e));
    console.error(`[job ${job.id}] ${canceled ? "stopped by its owner" : "failed"}: ${internal}`);
    const userFacing = e instanceof UserError || e instanceof TimelineTooLong;
    // A failure the user can fix themselves, or a Stop, is not an incident; anything else is worth a look.
    if (!userFacing && !canceled) reportError(stopped ? "job-deadline" : "job-failed", e, `job ${job.id} (${job.type}, attempt ${job.attempts})${stopped ? `, ${abortReason(deadline.signal)}` : ""}`);
    await rec.close();
    await failAndRefund(
      job,
      canceled
        ? stoppedMessage(job.type)
        : userFacing
          ? (e as Error).message
          : stopped
            ? "This edit took too long and was stopped. You weren't charged — please try again."
            : "Something went wrong while editing. You weren't charged — please try again.",
      internal,
    );
  } finally {
    clearTimeout(timer);
    clearInterval(stopPoll);
    // The job's scratch files go; the downloaded clips stay a while for the next change (lib/retention.ts).
    await clearProjectScratch(job.projectId).catch((e) => console.error(`[job ${job.id}] cleanup failed: ${e instanceof Error ? e.message : e}`));
    await trimRenderCaches().catch((e) => console.error(`[job ${job.id}] render cache trim failed: ${e instanceof Error ? e.message : e}`));
  }
}

/** Edits this long email when they're ready, if nobody had the editor open at the end. */
const READY_EMAIL_AFTER_MS = 3 * 60_000;
/** The editor asks every 1.5 s and notes it every 20 s (lib/job-live.ts): a minute without means the page was left. */
const AWAY_AFTER_MS = 60_000;

/** A long edit finished while its owner was away from the editor: tell them by email (lib/email.ts limits how often). */
async function emailIfAway(job: Job, started: number): Promise<void> {
  if (Date.now() - started < READY_EMAIL_AFTER_MS) return;
  const [row] = await db.select({ watchedAt: jobs.watchedAt }).from(jobs).where(eq(jobs.id, job.id));
  if (row?.watchedAt && Date.now() - row.watchedAt.getTime() < AWAY_AFTER_MS) return;
  const [[owner], [project]] = await Promise.all([
    db.select({ email: user.email }).from(user).where(eq(user.id, job.userId)),
    db.select({ title: projects.title }).from(projects).where(eq(projects.id, job.projectId)),
  ]);
  if (!owner?.email) return;
  const base = (process.env.APP_URL || "http://localhost:3100").replace(/\/$/, "");
  const sent = await sendReadyEmail(owner.email, project?.title ?? "Your video", `${base}/app/p/${job.projectId}`);
  if (sent) console.log(`[job ${job.id}] emailed that it's ready (took ${Math.round((Date.now() - started) / 60_000)} min, editor closed)`);
}

/**
 * Background work (lib/jobs.ts: BACKGROUND_JOBS): no project status, no chat message, nothing charged or refunded. A
 * failure is logged; the editor plays the uploads themselves where it can.
 */
async function processBackground(job: Job, started: number) {
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(new JobStopped(`ran past its ${Math.round(jobDeadlineMs() / 60_000)} min deadline`)), jobDeadlineMs());
  try {
    const r = await withJobSignal(deadline.signal, () => runProxies(job));
    await finishJob(job.id, "done");
    console.log(`[job ${job.id}] ${r.made} preview cop${r.made === 1 ? "y" : "ies"}${r.skipped ? `, ${r.skipped} skipped` : ""} in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  } catch (e) {
    console.error(`[job ${job.id}] preview copies failed: ${e instanceof Error ? e.message : e}`);
    await finishJob(job.id, "failed", e instanceof Error ? e.message : String(e));
  } finally {
    clearTimeout(timer);
  }
}

/** Mark a job failed, refund what it reserved and tell the user in the chat. */
export async function failAndRefund(job: Pick<Job, "id" | "projectId" | "userId" | "payload">, userMessage: string, internal?: string) {
  await finishJob(job.id, "failed", internal ?? userMessage);
  await settleJob(job.userId, job.projectId, job.id, 0, "job failed");
  const [p] = await db.select({ currentVersionId: projects.currentVersionId }).from(projects).where(eq(projects.id, job.projectId));
  await db
    .update(projects)
    .set({ status: p?.currentVersionId ? "ready" : "failed", error: userMessage, updatedAt: new Date() })
    .where(eq(projects.id, job.projectId));
  await say(job.projectId, userMessage, { jobId: job.id });
}

export async function handleRecovered(ids: Array<{ id: string; status: string }>) {
  for (const r of ids) {
    if (r.status !== "failed") {
      console.log(`[recover] job ${r.id} re-queued`);
      continue;
    }
    const [job] = await db.select().from(jobs).where(eq(jobs.id, r.id));
    // Background work fails quietly: nobody was waiting for it.
    if (job && !BACKGROUND_JOBS.includes(job.type)) await failAndRefund(job, "The editor stopped responding. You weren't charged — please try again.");
  }
}
