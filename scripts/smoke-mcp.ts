/**
 * End-to-end smoke test through the public MCP API: upload two clips with signed URLs, start an edit, wait for the
 * render, look at it (catalog, transcript, frames, timeline), make exact timeline edits, a chat change and a restyle.
 * Needs the web server and worker running.
 *   VOLT_API_KEY=kv_sk_… npx tsx scripts/smoke-mcp.ts [baseUrl]
 */
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const base = (process.argv[2] || "http://localhost:3100").replace(/\/$/, "");
const key = process.env.VOLT_API_KEY;
if (!key) throw new Error("Set VOLT_API_KEY");

type Content = { type: string; text?: string; data?: string; mimeType?: string };
type Result = { structuredContent?: Record<string, any>; content?: Content[]; isError?: boolean };

let id = 0;
/** The whole tool result (images included), errors and all. */
async function raw(name: string, args: Record<string, unknown>): Promise<Result> {
  const r = await fetch(`${base}/api/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${key}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method: "tools/call", params: { name, arguments: args } }),
  });
  const j = (await r.json()) as { result?: Result; error?: { message: string } };
  if (j.error) throw new Error(`${name}: ${j.error.message}`);
  return j.result ?? {};
}
async function tool(name: string, args: Record<string, unknown>) {
  const res = await raw(name, args);
  if (res.isError) throw new Error(`${name}: ${res.content?.[0]?.text}`);
  return (res.structuredContent ?? JSON.parse(res.content?.[0]?.text ?? "{}")) as Record<string, any>;
}

let failures = 0;
const check = (ok: unknown, pass: string, fail: string) => {
  console.log(ok ? `PASS ${pass}` : `FAIL ${fail}`);
  if (!ok) failures++;
};

/** Waits until the video has `versions` versions and nothing running. */
async function waitFor(projectId: string, versions: number, label: string) {
  const t0 = Date.now();
  let v: Record<string, any> = {};
  while (Date.now() - t0 < 20 * 60_000) {
    await new Promise((r) => setTimeout(r, 4000));
    v = await tool("kivoedit_get_video", { project_id: projectId });
    process.stdout.write(`\r${label}: ${v.status} ${v.progress ?? ""}            `);
    if ((v.status === "ready" && (v.versions ?? 0) >= versions) || v.status === "failed") break;
  }
  console.log();
  if (v.status !== "ready" || (v.versions ?? 0) < versions) throw new Error(`${label} did not finish: ${JSON.stringify(v).slice(0, 400)}`);
  console.log(`PASS ${label} ready in ${Math.round((Date.now() - t0) / 1000)}s`);
  return v;
}

const clips = ["samples/clips/02_vertical_mandelbrot.mp4", "samples/clips/06_vertical_hue.mp4"];
const files = await Promise.all(clips.map(async (c) => ({ name: path.basename(c), size_bytes: (await stat(c)).size })));
const up = await tool("kivoedit_upload_files", { files });
const project = up.project_id as string;
console.log("project", project);

// Signed URLs reject a body that doesn't match the declared size.
const first = up.uploads[0];
const bad = await fetch(first.upload_url, { method: "PUT", headers: { "content-type": first.content_type ?? "video/mp4" }, body: new Uint8Array(10) });
check(bad.status >= 400, `size-mismatch upload rejected (${bad.status})`, `size-mismatch upload accepted (${bad.status})`);

for (const [i, u] of up.uploads.entries()) {
  const body = await readFile(clips[i]!);
  const r = await fetch(u.upload_url, { method: "PUT", headers: { "content-type": u.content_type ?? "video/mp4" }, body });
  if (!r.ok) throw new Error(`upload ${i} failed: ${r.status} ${await r.text()}`);
}
console.log("PASS uploads");

await tool("kivoedit_start_video", { project_id: project, prompt: "8 second hype edit, big captions", style: "hype", length_seconds: 8, format: "9:16" });
await waitFor(project, 1, "edit");

// What an agent reads before changing anything.
const styles = await tool("kivoedit_list_styles", {});
check(
  styles.looks_detail?.length === styles.looks?.length && styles.looks.length >= 8 && styles.templates?.length > 0 && styles.graphics?.some((g: any) => g.type === "number" && "value" in g.fields),
  `catalog: ${styles.looks.length} looks, ${styles.templates.length} templates, ${styles.graphics.length} graphics with fields`,
  "the catalog is missing looks, templates or graphic fields",
);
const transcript = await tool("kivoedit_get_transcript", { project_id: project });
check(transcript.scope === "edit" && Array.isArray(transcript.lines), `transcript (edit): ${transcript.lines.length} lines`, `transcript: ${JSON.stringify(transcript).slice(0, 200)}`);
const sources = await tool("kivoedit_get_transcript", { project_id: project, source: true });
check(sources.scope === "source" && sources.clips?.length === 2, "transcript (source): 2 clips", `source transcript: ${JSON.stringify(sources).slice(0, 200)}`);
const shot = await raw("kivoedit_get_frames", { project_id: project, count: 3 });
const images = (shot.content ?? []).filter((c) => c.type === "image");
check(
  !shot.isError && images.length === 3 && images.every((i) => i.mimeType === "image/jpeg" && i.data?.startsWith("/9j/")) && shot.structuredContent?.frames?.length === 3,
  `frames: 3 JPEGs, ${Math.round(images.reduce((n, i) => n + (i.data?.length ?? 0) * 0.75, 0) / 3 / 1024)} KB each`,
  `frames: ${shot.isError ? shot.content?.[0]?.text : `${images.length} images`}`,
);
const tl = await tool("kivoedit_get_timeline", { project_id: project });
check(tl.settings?.style === "hype" && tl.duration > 4, `timeline: ${tl.duration.toFixed(1)} s, style ${tl.settings?.style}`, `timeline: ${JSON.stringify(tl.settings)} ${tl.duration}`);

// Refused operations come back as errors that say why.
const nothing = await raw("kivoedit_edit_timeline", { project_id: project, operations: [{ op: "tighten" }] });
check(nothing.isError && /Nothing to tighten/.test(nothing.content?.[0]?.text ?? ""), "tighten with no speech is refused with a reason", `tighten: ${nothing.content?.[0]?.text}`);
const empty = await raw("kivoedit_restyle", { project_id: project });
check(empty.isError && /at least one setting/.test(empty.content?.[0]?.text ?? ""), "a restyle with no settings is refused", `empty restyle: ${empty.content?.[0]?.text}`);

// Exact edits: up to a second from the middle of the longest shot, a number card where it fits, a new track.
const longest = [...tl.shots].sort((a: any, b: any) => b.until - b.at - (a.until - a.at))[0];
const cutLen = Math.min(1, Math.round((longest.until - longest.at - 0.6) * 100) / 100);
const cutAt = Math.round(((longest.at + longest.until) / 2 - cutLen / 2) * 100) / 100;
const hookEnd = tl.text?.find((t: any) => t.type === "hook" && t.start < 1)?.end ?? 0;
const centre = new Set(["number", "list", "emphasis"]);
const free = (a: number, b: number) => !(a < cutAt + cutLen && cutAt < b) && !tl.text?.some((t: any) => centre.has(t.type) && t.start < b && a < t.end);
let cardAt = Math.ceil(hookEnd * 10) / 10;
while (cardAt + 1.5 < tl.duration && !free(cardAt, cardAt + 1.5)) cardAt += 0.25;
if (hookEnd > 0.3) {
  const during = await raw("kivoedit_edit_timeline", { project_id: project, operations: [{ op: "add_text", type: "number", value: "10K", text: "views", start: 0.1, end: 1.6 }] });
  check(during.isError && /hook owns the opening/.test(during.content?.[0]?.text ?? ""), "a number card during the hook is refused with where it can go", `card during the hook: ${during.content?.[0]?.text}`);
}
const edited = await tool("kivoedit_edit_timeline", {
  project_id: project,
  operations: [
    { op: "cut_range", start: cutAt, end: cutAt + cutLen },
    { op: "add_text", type: "number", value: "10K", text: "views", start: cardAt, end: cardAt + 1.5 },
    { op: "set_audio", new_track: true },
  ],
});
console.log(`  notes: ${(edited.notes ?? []).join("; ")}`);
await waitFor(project, 2, "timeline edit");
const tl2 = await tool("kivoedit_get_timeline", { project_id: project });
check(Math.abs(tl2.duration - (tl.duration - cutLen)) < 0.05, `the cut took ${cutLen} s out of shot ${longest.shot} (${tl.duration.toFixed(2)} → ${tl2.duration.toFixed(2)} s)`, `duration ${tl.duration} → ${tl2.duration}, expected ${cutLen} s less`);
check(tl2.text?.some((t: any) => t.type === "number" && t.value === "10K"), `the number card is on the timeline at ${cardAt} s`, `graphics: ${JSON.stringify(tl2.text)}`);

await tool("kivoedit_edit_video", { project_id: project, instruction: "make it shorter" });
await waitFor(project, 3, "chat edit");

await tool("kivoedit_restyle", { project_id: project, style: "cinematic", caption_style: "boxed" });
await waitFor(project, 4, "restyle");
const tl4 = await tool("kivoedit_get_timeline", { project_id: project });
check(tl4.settings?.style === "cinematic" && tl4.settings?.caption_style === "boxed" && tl4.settings?.look === tl.settings?.look, "restyle set the style and captions and kept the look", `settings after restyle: ${JSON.stringify(tl4.settings)}`);

console.log(failures ? `\n${failures} check(s) failed` : "\nAll MCP checks passed");
process.exit(failures ? 1 : 0);
