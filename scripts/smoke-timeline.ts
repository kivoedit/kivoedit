/**
 * End-to-end test of hand edits through the public MCP API: upload a clip, make the first edit, read the timeline,
 * then send exact timeline operations (delete/trim a shot, captions, a hook, an end card) and check the new version.
 * Needs the web server and worker running.
 *   VOLT_API_KEY=kv_sk_… npx tsx scripts/smoke-timeline.ts <video file> [baseUrl]
 */
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const file = process.argv[2];
const base = (process.argv[3] || "http://localhost:3100").replace(/\/$/, "");
const key = process.env.VOLT_API_KEY;
if (!key || !file) throw new Error("Usage: VOLT_API_KEY=… tsx scripts/smoke-timeline.ts <video file> [baseUrl]");

let rpc = 0;
async function call(name: string, args: Record<string, unknown>) {
  const r = await fetch(`${base}/api/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${key}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++rpc, method: "tools/call", params: { name, arguments: args } }),
  });
  const j = (await r.json()) as { result?: { structuredContent?: Record<string, unknown>; content?: Array<{ text: string }>; isError?: boolean }; error?: { message: string } };
  if (j.error || j.result?.isError) throw new Error(`${name}: ${j.error?.message ?? j.result?.content?.[0]?.text}`);
  return { data: (j.result?.structuredContent ?? {}) as Record<string, any>, text: j.result?.content?.[0]?.text ?? "" };
}

async function waitFor(projectId: string, versions: number) {
  const t0 = Date.now();
  while (Date.now() - t0 < 6 * 60_000) {
    await new Promise((r) => setTimeout(r, 3000));
    const { data } = await call("kivoedit_get_video", { project_id: projectId });
    if (data.status === "failed") throw new Error("job failed");
    if (data.status === "ready" && (data.versions ?? 0) >= versions) return { data, secs: Math.round((Date.now() - t0) / 1000) };
  }
  throw new Error("timed out");
}

const tools = await fetch(`${base}/api/mcp`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${key}` }, body: JSON.stringify({ jsonrpc: "2.0", id: 0, method: "tools/list" }) }).then((r) => r.json() as Promise<{ result: { tools: Array<{ name: string }> } }>);
const names = tools.result.tools.map((t) => t.name);
console.log(names.includes("kivoedit_edit_timeline") && names.includes("kivoedit_get_timeline") ? "PASS tools listed" : `FAIL tools: ${names.join(",")}`);

const size = (await stat(file)).size;
const { data: up } = await call("kivoedit_upload_files", { files: [{ name: path.basename(file), size_bytes: size }] });
const u = up.uploads[0];
const put = await fetch(u.upload_url, { method: "PUT", headers: { "content-type": u.content_type ?? "video/mp4" }, body: await readFile(file) });
if (!put.ok) throw new Error(`upload failed ${put.status}`);
await call("kivoedit_start_video", { project_id: up.project_id, prompt: "talking head, keep my voice", style: "talking", format: "9:16" });
const first = await waitFor(up.project_id, 1);
console.log(`PASS first edit in ${first.secs}s (${first.data.duration?.toFixed?.(1)}s video)`);

const tl = await call("kivoedit_get_timeline", { project_id: up.project_id });
const shots = tl.data.shots.length as number;
console.log(`PASS timeline: ${shots} shots, ${tl.data.text.length} text, captions ${tl.data.captions.enabled ? tl.data.captions.style : "off"}`);

// Bad input is rejected with a readable message (no job queued).
try {
  await call("kivoedit_edit_timeline", { project_id: up.project_id, operations: [{ op: "delete_shot", shot: 999 }] });
  console.log("FAIL bad shot number accepted");
} catch (e) {
  console.log(`PASS bad op rejected: ${(e as Error).message.slice(0, 80)}`);
}

const ops: Array<Record<string, unknown>> = [
  { op: "add_text", type: "hook", text: "3 things I wish I knew", start: 0, end: 2.4 },
  // An end card sits on the last two seconds (of the edit as it stands before the shot below is deleted).
  { op: "add_text", type: "cta", text: "Follow for part 2", start: Math.max(0, Number(first.data.duration ?? 4) - 4), end: Math.max(2, Number(first.data.duration ?? 4) - 2) },
  { op: "set_captions", style: "neon", position: "top" },
  { op: "set_shot", shot: 1, effect: "zoom_in" },
];
if (shots > 1) ops.unshift({ op: "delete_shot", shot: shots });
await call("kivoedit_edit_timeline", { project_id: up.project_id, summary: "Hook, end card, neon captions, zoom on shot 1", operations: ops });
const second = await waitFor(up.project_id, 2);
const after = await call("kivoedit_get_timeline", { project_id: up.project_id });
const ok = after.data.shots.length === (shots > 1 ? shots - 1 : shots) && after.data.text.some((t: any) => t.type === "hook") && after.data.captions.style === "neon" && after.data.shots[0].effect === "zoom_in";
console.log(`${ok ? "PASS" : "FAIL"} timeline edit rendered in ${second.secs}s: ${after.data.shots.length} shots, text [${after.data.text.map((t: any) => `${t.type}@${t.start}`).join(", ")}], captions ${after.data.captions.style}/${after.data.captions.position}`);
console.log(`project ${up.project_id}`);
