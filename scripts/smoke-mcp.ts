/**
 * End-to-end smoke test through the public MCP API: upload two clips with signed URLs, start an edit, wait for the
 * render, then request a chat change. Needs the web server and worker running.
 *   VOLT_API_KEY=kv_sk_… npx tsx scripts/smoke-mcp.ts [baseUrl]
 */
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const base = (process.argv[2] || "http://localhost:3100").replace(/\/$/, "");
const key = process.env.VOLT_API_KEY;
if (!key) throw new Error("Set VOLT_API_KEY");

let id = 0;
async function tool(name: string, args: Record<string, unknown>) {
  const r = await fetch(`${base}/api/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${key}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method: "tools/call", params: { name, arguments: args } }),
  });
  const j = (await r.json()) as { result?: { structuredContent?: Record<string, unknown>; content?: Array<{ text: string }>; isError?: boolean }; error?: { message: string } };
  if (j.error || j.result?.isError) throw new Error(`${name}: ${j.error?.message ?? j.result?.content?.[0]?.text}`);
  return (j.result?.structuredContent ?? JSON.parse(j.result?.content?.[0]?.text ?? "{}")) as Record<string, any>;
}

const clips = ["samples/clips/02_vertical_mandelbrot.mp4", "samples/clips/06_vertical_hue.mp4"];
const files = await Promise.all(clips.map(async (c) => ({ name: path.basename(c), size_bytes: (await stat(c)).size })));
const up = await tool("kivoedit_upload_files", { files });
console.log("project", up.project_id);

// Signed URLs reject a body that doesn't match the declared size.
const first = up.uploads[0];
const bad = await fetch(first.upload_url, { method: "PUT", headers: { "content-type": first.content_type ?? "video/mp4" }, body: new Uint8Array(10) });
console.log(bad.status >= 400 ? `PASS size-mismatch upload rejected (${bad.status})` : `FAIL size-mismatch upload accepted (${bad.status})`);

for (const [i, u] of up.uploads.entries()) {
  const body = await readFile(clips[i]!);
  const r = await fetch(u.upload_url, { method: "PUT", headers: { "content-type": u.content_type ?? "video/mp4" }, body });
  if (!r.ok) throw new Error(`upload ${i} failed: ${r.status} ${await r.text()}`);
}
console.log("PASS uploads");

await tool("kivoedit_start_video", { project_id: up.project_id, prompt: "8 second hype edit, big captions", style: "hype", length_seconds: 8, format: "9:16" });
const t0 = Date.now();
let v: Record<string, any> = {};
while (Date.now() - t0 < 6 * 60_000) {
  await new Promise((r) => setTimeout(r, 4000));
  v = await tool("kivoedit_get_video", { project_id: up.project_id });
  process.stdout.write(`\r${v.status} ${v.progress ?? ""} ${v.stage ?? ""}            `);
  if (v.status === "ready" || v.status === "failed") break;
}
console.log();
if (v.status !== "ready") throw new Error(`edit did not finish: ${JSON.stringify(v).slice(0, 400)}`);
console.log(`PASS edit ready in ${Math.round((Date.now() - t0) / 1000)}s`);

await tool("kivoedit_edit_video", { project_id: up.project_id, instruction: "make it shorter" });
const t1 = Date.now();
while (Date.now() - t1 < 6 * 60_000) {
  await new Promise((r) => setTimeout(r, 4000));
  v = await tool("kivoedit_get_video", { project_id: up.project_id });
  if (v.status === "ready" && (v.versions ?? 0) >= 2) break;
  if (v.status === "failed") break;
}
console.log(v.status === "ready" ? `PASS chat edit ready (${v.versions} versions)` : `FAIL chat edit: ${v.status}`);
