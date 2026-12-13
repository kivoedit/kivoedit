/**
 * The director benchmark: the same clips edited several ways ("arms"), today's editor against the director with the
 * editing skills. Each arm runs the real CLI (scripts/edit.ts); the results go side by side with their cost and time,
 * as a page with a player per arm (index.html) and one side-by-side video per set.
 *
 *   npx tsx scripts/bench-director.ts --clip talk.mp4 --arms headline:off,headline:on,chrome:on
 *   npx tsx scripts/bench-director.ts --manifest bench/sets.json --arms headline:off,headline:on
 *
 * An arm is template:director, where director is on or off; "off" is today's editor. A manifest is
 * [{ "id": "talk1", "files": ["a.mp4"] }, …]. Every run bills Claude (the planner, and the director in "on" arms).
 *
 *   npx tsx scripts/bench-director.ts --rebuild .volt/bench-out/<run>
 *
 * makes the side-by-side videos and the page again from a run's results.json, without editing (or billing) again.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";

interface BenchSet {
  id: string;
  files: string[];
}
interface Arm {
  template: string;
  director: boolean;
  label: string;
}
interface ArmResult {
  arm: Arm;
  ok: boolean;
  output?: string;
  jobDir?: string;
  seconds?: number;
  duration?: number;
  costUsd?: number;
  claudeUsd?: number;
  director?: { model: string; usd: number; seconds: number; steps: number; skills: string[]; fixed: boolean; note: string };
  /** What the director did, from its log: its edit's tool calls, then its check's. */
  did?: { edit: string; check: string };
  warnings?: string[];
  error?: string;
}

const { values } = parseArgs({
  options: {
    clip: { type: "string", multiple: true },
    manifest: { type: "string" },
    arms: { type: "string", default: "headline:off,headline:on" },
    out: { type: "string" },
    effort: { type: "string" },
    usd: { type: "string" },
    rebuild: { type: "string" },
  },
});

function arms(spec: string): Arm[] {
  return spec
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [template, mode = "on"] = s.split(":");
      const director = mode === "on";
      return { template: template!, director, label: `${template}${director ? " + director" : " (today)"}` };
    });
}

async function sets(): Promise<BenchSet[]> {
  if (values.manifest) return JSON.parse(await readFile(values.manifest, "utf8")) as BenchSet[];
  const clips = values.clip ?? [];
  if (!clips.length) throw new Error("Give --clip <file> (once or more) or --manifest <sets.json>.");
  return clips.map((f) => ({ id: path.basename(f).replace(/\.[^.]+$/, ""), files: [f] }));
}

/** Run a program (no shell, so paths with spaces pass as they are); its output, with the time it took. */
function run(cmd: string, args: string[], env: NodeJS.ProcessEnv = process.env): Promise<{ code: number; out: string; ms: number }> {
  const t0 = Date.now();
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { env });
    p.on("error", (e) => resolve({ code: 1, out: String(e), ms: Date.now() - t0 }));
    let out = "";
    p.stdout.on("data", (d: Buffer) => (out += d.toString()));
    p.stderr.on("data", (d: Buffer) => (out += d.toString()));
    p.on("close", (code) => resolve({ code: code ?? 1, out, ms: Date.now() - t0 }));
  });
}

/** The edit CLI, run by this Node with tsx, as "npm run edit" does. */
const TSX = path.resolve("node_modules/tsx/dist/cli.mjs");

async function runArm(set: BenchSet, arm: Arm, dir: string): Promise<ArmResult> {
  const output = path.join(dir, `${set.id}--${arm.template}-${arm.director ? "director" : "today"}.mp4`);
  const env = { ...process.env, ...(values.effort ? { AI_DIRECTOR_EFFORT: values.effort } : {}), ...(values.usd ? { AI_DIRECTOR_USD: values.usd } : {}) };
  const args = [TSX, "scripts/edit.ts", ...set.files, "--template", arm.template, arm.director ? "--director" : "--no-director", "-o", output];
  console.log(`  ${set.id} · ${arm.label} …`);
  const r = await run(process.execPath, args, env);
  const jobDir = /Job files \(EDL, analysis, report\): (.+)$/m.exec(r.out)?.[1]?.trim();
  if (r.code !== 0 || !jobDir || !existsSync(output)) {
    const error = r.out.split("\n").filter((l) => /error|fail/i.test(l)).slice(-3).join(" | ") || r.out.slice(-400);
    console.log(`    failed: ${error}`);
    return { arm, ok: false, error };
  }
  const report = JSON.parse(await readFile(path.join(jobDir, "report.json"), "utf8")) as { costUsd: number; usage: { claudeUsd: number }; warnings: string[]; director?: ArmResult["director"] };
  const probe = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", output]);
  const result: ArmResult = {
    arm,
    ok: true,
    output,
    jobDir,
    seconds: Math.round(r.ms / 100) / 10,
    duration: Number(probe.out.trim()) || undefined,
    costUsd: report.costUsd,
    claudeUsd: report.usage.claudeUsd,
    director: report.director,
    did: report.director ? await didOf(jobDir) : undefined,
    warnings: report.warnings,
  };
  console.log(`    ${result.duration?.toFixed(1)} s video in ${result.seconds} s · AI $${(result.costUsd ?? 0).toFixed(3)}${result.director ? ` (director $${result.director.usd.toFixed(3)}, ${result.director.steps} steps${result.director.fixed ? ", fixed" : ""})` : ""}`);
  return result;
}

/** The director's tool calls in a line each for its edit and its check ("get_frames ×2, cut_range, finish"). */
async function didOf(jobDir: string): Promise<ArmResult["did"]> {
  const log = JSON.parse(await readFile(path.join(jobDir, "agent.json"), "utf8").catch(() => "{}")) as { steps?: Array<{ calls: Array<{ tool: string }> }> };
  const calls = (log.steps ?? []).flatMap((s) => s.calls.map((c) => c.tool));
  const end = calls.indexOf("finish");
  const line = (tools: string[]) => {
    const counts = new Map<string, number>();
    for (const t of tools) if (t !== "finish" && t !== "read_skill") counts.set(t, (counts.get(t) ?? 0) + 1);
    return [...counts].map(([t, n]) => (n > 1 ? `${t} ×${n}` : t)).join(", ") || "nothing";
  };
  return { edit: line(end >= 0 ? calls.slice(0, end) : calls), check: end >= 0 && end < calls.length - 1 ? line(calls.slice(end + 1)) : "no changes" };
}

/** The arms of a set next to each other (each 540 px wide, held on its last frame), labelled; the last arm's sound. */
async function sideBySide(set: BenchSet, results: ArmResult[], dir: string): Promise<string | null> {
  const done = results.filter((r) => r.ok && r.output);
  if (done.length < 2) return null;
  const longest = Math.max(...done.map((r) => r.duration ?? 0));
  const font = "public/fonts/Inter-Variable.ttf";
  const text = (s: string) => s.replace(/[\\:'%]/g, (c) => `\\${c}`);
  const filters = done.map((r, i) => {
    const cost = `AI $${(r.costUsd ?? 0).toFixed(2)}${r.director ? ` · director $${r.director.usd.toFixed(2)}` : ""}`;
    return `[${i}:v]scale=540:960:force_original_aspect_ratio=decrease,pad=540:960:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,tpad=stop_mode=clone:stop_duration=${Math.max(0, longest - (r.duration ?? longest)).toFixed(2)},drawbox=y=0:w=540:h=86:color=black@0.6:t=fill,drawtext=fontfile=${font}:text='${text(r.arm.label)}':x=18:y=14:fontsize=28:fontcolor=white,drawtext=fontfile=${font}:text='${text(cost)}':x=18:y=52:fontsize=22:fontcolor=0xFFD400[v${i}]`;
  });
  const out = path.join(dir, `${set.id}--side-by-side.mp4`);
  const args = [
    "-y",
    "-v",
    "error",
    ...done.flatMap((r) => ["-i", r.output!]),
    "-filter_complex",
    `${filters.join(";")};${done.map((_, i) => `[v${i}]`).join("")}hstack=inputs=${done.length}[v]`,
    "-map",
    "[v]",
    "-map",
    `${done.length - 1}:a?`,
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "22",
    "-c:a",
    "aac",
    "-t",
    longest.toFixed(2),
    out,
  ];
  const r = await run("ffmpeg", args);
  if (r.code !== 0) {
    console.log(`    side-by-side failed: ${r.out.slice(-300)}`);
    return null;
  }
  return out;
}

function page(all: SetResults[], dir: string): string {
  const rel = (f: string) => path.relative(dir, f).split(path.sep).join("/");
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const rows = all
    .map(({ set, results, sideBySide: both }) => {
      const cells = results
        .map((r) => {
          if (!r.ok) return `<figure class="arm"><div class="fail">${esc(r.arm.label)}: failed<br><small>${esc(r.error ?? "")}</small></div></figure>`;
          const d = r.director;
          return `<figure class="arm">
  <video src="${rel(r.output!)}" controls preload="metadata" playsinline></video>
  <figcaption><b>${esc(r.arm.label)}</b>
    <span>${r.duration?.toFixed(1)} s video · made in ${r.seconds} s · AI $${(r.costUsd ?? 0).toFixed(3)}</span>
    ${d ? `<span>Director: ${esc(d.model)} · $${d.usd.toFixed(3)} · ${d.steps} steps${d.fixed ? " · fixed after its check" : ""}</span><span>Skills: ${esc(d.skills.join(", ") || "none")}</span>${r.did ? `<span>Edit: ${esc(r.did.edit)}</span><span>Check: ${esc(r.did.check)}</span>` : ""}<q>${esc(d.note)}</q>` : ""}
    ${(r.warnings ?? []).length ? `<details><summary>${r.warnings!.length} notes</summary><ul>${r.warnings!.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></details>` : ""}
  </figcaption>
</figure>`;
        })
        .join("\n");
      return `<section><h2>${esc(set.id)}${both ? ` <a href="${rel(both)}">side-by-side video</a>` : ""}</h2><div class="row">${cells}</div></section>`;
    })
    .join("\n");
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>KivoEdit director benchmark</title>
<style>
body{margin:0;padding:28px;background:#0d0d10;color:#eee;font:15px/1.45 system-ui,-apple-system,Segoe UI,sans-serif}
h1{margin:0 0 4px;font-size:22px}p.sub{margin:0 0 24px;color:#999}
section{margin:0 0 36px}h2{font-size:16px;margin:0 0 12px;color:#ffd400}h2 a{color:#9ab;font-size:13px;font-weight:400;margin-left:10px}
.row{display:flex;gap:18px;flex-wrap:wrap}
.arm{margin:0;width:300px;background:#17171c;border-radius:14px;overflow:hidden}
video{width:300px;aspect-ratio:9/16;background:#000;display:block}
figcaption{padding:10px 12px;display:flex;flex-direction:column;gap:3px;font-size:13px;color:#bbb}
figcaption b{color:#fff;font-size:14px}q{color:#ddd;font-style:italic}
details{margin-top:4px}ul{margin:4px 0 0 16px;padding:0}.fail{padding:16px;color:#f77}
</style></head><body>
<h1>KivoEdit director benchmark</h1>
<p class="sub">Same clips, edited each way. "Today" is the current editor; "+ director" is Opus with the editing skills. Costs are what Claude, Groq and Whisper billed for that run.</p>
${rows}
</body></html>`;
}

type SetResults = { set: BenchSet; results: ArmResult[]; sideBySide: string | null };

/** The side-by-side videos and the page again, from a run's results. */
async function rebuild(dir: string) {
  const all = JSON.parse(await readFile(path.join(dir, "results.json"), "utf8")) as SetResults[];
  for (const s of all) s.sideBySide = await sideBySide(s.set, s.results, dir);
  await writeFile(path.join(dir, "results.json"), JSON.stringify(all, null, 2));
  await writeFile(path.join(dir, "index.html"), page(all, dir));
  console.log(`Rebuilt ${all.length} set(s): ${path.join(dir, "index.html")}`);
}

async function main() {
  if (values.rebuild) return rebuild(path.resolve(values.rebuild));
  const list = await sets();
  const plan = arms(values.arms!);
  const dir = path.resolve(values.out ?? path.join(".volt", "bench-out", new Date().toISOString().replace(/[:.]/g, "-")));
  await mkdir(dir, { recursive: true });
  console.log(`Director benchmark: ${list.length} set(s) × ${plan.length} arms → ${dir}`);
  const all: SetResults[] = [];
  for (const set of list) {
    const results: ArmResult[] = [];
    for (const arm of plan) results.push(await runArm(set, arm, dir));
    const sbs = await sideBySide(set, results, dir);
    all.push({ set, results, sideBySide: sbs });
    // Written after every set, so a long run can be looked at as it goes.
    await writeFile(path.join(dir, "results.json"), JSON.stringify(all, null, 2));
    await writeFile(path.join(dir, "index.html"), page(all, dir));
  }
  const spent = all.flatMap((a) => a.results).reduce((s, r) => s + (r.costUsd ?? 0), 0);
  console.log(`\nDone: ${path.join(dir, "index.html")} · AI spend $${spent.toFixed(3)}`);
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
