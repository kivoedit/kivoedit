import { and, desc, eq } from "drizzle-orm";
import { z, ZodError } from "zod";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import { VIBE_PRESETS } from "@/engine/presets";
import { ASPECTS, CAPTION_STYLE_IDS, GRAPHICS_LEVELS, VIBES } from "@/engine/types";
import { addLinks, addUploads, completeUploads, createProject, FileSpec, startGeneration, startRevision, type GenerateInput } from "@/lib/actions";
import { HttpError } from "@/lib/api";
import { userFromApiKey } from "@/lib/apikeys";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { projectDetail } from "@/lib/projects";

/**
 * Volt MCP server (Model Context Protocol, Streamable HTTP, stateless JSON responses).
 * Lets Claude, Cursor, ChatGPT or any MCP client create and edit Volt videos with a personal API key:
 *   Authorization: Bearer volt_sk_…   (or ?key=volt_sk_… for clients that can't send headers)
 */
export const runtime = "nodejs";

const SUPPORTED_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

type Json = Record<string, unknown>;
interface RpcMessage {
  jsonrpc: "2.0";
  id?: string | number | null;
  method?: string;
  params?: Json;
}
type User = { id: string; name: string; email: string };

const editOptionsProps = {
  prompt: { type: "string", description: "How to edit it, in plain words, e.g. '30s gym reel cut to the beat, big captions, start with the deadlift'." },
  style: { type: "string", enum: [...VIBES, "auto"], description: "Editing style. 'auto' lets Volt choose from the footage." },
  length_seconds: { type: "integer", minimum: 5, maximum: 180, description: "Target length. Omit to let Volt choose." },
  format: { type: "string", enum: [...ASPECTS, "auto"], description: "9:16 for Reels/TikTok/Shorts, 1:1 square, 16:9 YouTube." },
  captions: { type: "boolean", description: "Burn in word-by-word captions (default true)." },
  caption_style: { type: "string", enum: [...CAPTION_STYLE_IDS] },
  motion_graphics: { type: "string", enum: [...GRAPHICS_LEVELS], description: "Kinetic hooks, number reveals, callouts (default subtle)." },
  music: { type: "string", enum: ["auto", "original", "none"], description: "auto = Volt picks a track; original = keep clip audio." },
  variations: { type: "integer", minimum: 1, maximum: 5, description: "How many different takes to make (each counts as a video)." },
  mode: { type: "string", enum: ["edit", "enhance"], description: "edit (default) = cut raw clips into a new video. enhance = the footage is already edited: keep the cut and only add captions, zooms and motion graphics." },
};

const TOOLS = [
  {
    name: "volt_list_styles",
    title: "List Volt styles",
    description: "List the editing styles, caption styles, formats and motion-graphics levels Volt supports.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: "volt_create_video",
    title: "Create a video from links",
    description:
      "Create an edited video from 1-10 video links (direct .mp4/.mov links, Google Drive or Dropbox share links). Volt downloads, watches, cuts, captions and renders it, usually in 1-3 minutes. Returns a project_id — then call volt_get_video to check progress and get the download link.",
    inputSchema: { type: "object", properties: { video_urls: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 10 }, ...editOptionsProps }, required: ["video_urls"] },
  },
  {
    name: "volt_upload_files",
    title: "Upload local video files",
    description:
      "For videos on the user's computer: creates a project and returns one upload URL per file. Upload each file with an HTTP PUT (e.g. curl), then call volt_start_video with the project_id.",
    inputSchema: {
      type: "object",
      properties: { files: { type: "array", items: { type: "object", properties: { name: { type: "string" }, size_bytes: { type: "integer" } }, required: ["name", "size_bytes"] }, minItems: 1, maxItems: 30 } },
      required: ["files"],
    },
  },
  {
    name: "volt_start_video",
    title: "Start editing uploaded files",
    description: "Start the edit after the files from volt_upload_files have been uploaded.",
    inputSchema: { type: "object", properties: { project_id: { type: "string" }, ...editOptionsProps }, required: ["project_id"] },
  },
  {
    name: "volt_get_video",
    title: "Get video status",
    description: "Get the status/progress of a video and, when ready, its download link and versions.",
    inputSchema: { type: "object", properties: { project_id: { type: "string" } }, required: ["project_id"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "volt_edit_video",
    title: "Change an edited video",
    description: "Ask Volt to change the latest version in plain words, e.g. 'make it 20 seconds', 'more zooms', 'add a hook at the start', 'no captions', 'switch to 1:1'.",
    inputSchema: { type: "object", properties: { project_id: { type: "string" }, instruction: { type: "string" } }, required: ["project_id", "instruction"] },
  },
  {
    name: "volt_list_videos",
    title: "List my videos",
    description: "List the user's recent Volt videos with their status.",
    inputSchema: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 50 } } },
    annotations: { readOnlyHint: true },
  },
];

function generateInput(a: Json): GenerateInput {
  const captionsOn = a.captions === undefined ? undefined : Boolean(a.captions);
  return {
    prompt: typeof a.prompt === "string" ? a.prompt : undefined,
    vibe: (a.style as GenerateInput["vibe"]) ?? "auto",
    length: typeof a.length_seconds === "number" ? Math.round(a.length_seconds) : "auto",
    aspect: (a.format as GenerateInput["aspect"]) ?? "auto",
    captions: captionsOn === false ? { enabled: false, style: "bold" } : a.caption_style ? { enabled: true, style: a.caption_style as "bold" } : undefined,
    graphics: (a.motion_graphics as GenerateInput["graphics"]) ?? "subtle",
    music: (a.music as GenerateInput["music"]) ?? "auto",
    variations: typeof a.variations === "number" ? Math.round(a.variations) : 1,
    mode: a.mode === "enhance" ? "enhance" : "edit",
  };
}

const text = (t: string, structured?: Json) => ({ content: [{ type: "text", text: t }], ...(structured ? { structuredContent: structured } : {}) });

async function callTool(name: string, a: Json, user: User, origin: string) {
  const editor = (id: string) => `${origin}/app/p/${id}`;
  const str = (k: string) => {
    const v = a[k];
    if (typeof v !== "string" || !v) throw new HttpError(400, `Missing ${k}.`);
    return v;
  };

  switch (name) {
    case "volt_list_styles":
      return text(
        [
          "Styles: " + VIBES.map((v) => `${v} (${VIBE_PRESETS[v].description})`).join("; ") + "; auto (Volt decides).",
          "Caption styles: " + CAPTION_STYLE_IDS.map((c) => `${c} (${CAPTION_STYLES[c].label})`).join(", "),
          "Formats: 9:16, 1:1, 16:9. Motion graphics: off, subtle, rich.",
        ].join("\n"),
      );

    case "volt_create_video": {
      const urls = z.array(z.string().url().max(2000)).min(1, "Provide at least one video link in video_urls.").max(10, "Up to 10 links per video.").parse(a.video_urls);
      const input = generateInput(a);
      const id = await createProject(user.id, typeof a.prompt === "string" ? a.prompt.slice(0, 60) : undefined);
      try {
        await addLinks(user.id, id, urls);
        await startGeneration(user.id, id, input, "agent");
      } catch (e) {
        await db.delete(projects).where(and(eq(projects.id, id), eq(projects.userId, user.id)));
        throw e;
      }
      return text(`Started. Volt is downloading and editing the video (usually 1-3 minutes).\nproject_id: ${id}\nCheck progress with volt_get_video. Editor: ${editor(id)}`, { project_id: id, status: "queued", editor_url: editor(id) });
    }

    case "volt_upload_files": {
      const raw = z.array(z.object({ name: z.string().min(1).max(255), size_bytes: z.number().int().positive("size_bytes must be the file's exact size in bytes") })).min(1).max(30).parse(a.files);
      const files = raw.map((x) => FileSpec.parse({ name: x.name, size: x.size_bytes, type: x.name.toLowerCase().endsWith(".mov") ? "video/quicktime" : "video/mp4" }));
      const id = await createProject(user.id);
      let uploads: Awaited<ReturnType<typeof addUploads>>;
      try {
        uploads = await addUploads(user.id, id, files);
      } catch (e) {
        await db.delete(projects).where(and(eq(projects.id, id), eq(projects.userId, user.id)));
        throw e;
      }
      const lines = uploads.map((u) => `- ${u.name}:\n  curl -X PUT -H "Content-Type: ${u.contentType}" --upload-file "<path to ${u.name}>" "${u.uploadUrl}"`);
      return text(`project_id: ${id}\nUpload each file with an HTTP PUT (links expire in 3 hours):\n${lines.join("\n")}\nThen call volt_start_video with project_id "${id}".`, {
        project_id: id,
        uploads: uploads.map((u) => ({ name: u.name, upload_url: u.uploadUrl, content_type: u.contentType })),
      });
    }

    case "volt_start_video": {
      const id = str("project_id");
      await completeUploads(user.id, id);
      await startGeneration(user.id, id, generateInput(a), "agent");
      return text(`Editing started for ${id} (usually 1-3 minutes). Check progress with volt_get_video. Editor: ${editor(id)}`, { project_id: id, status: "queued" });
    }

    case "volt_get_video": {
      const id = str("project_id");
      const d = await projectDetail(id, user.id);
      const latest = d.versions.find((v) => v.id === d.currentVersionId) ?? d.versions[0];
      const job = d.job && (d.job.status === "queued" || d.job.status === "running") ? d.job : null;
      const lastReply = [...d.messages].reverse().find((m) => m.role === "assistant")?.text;
      const lines = [
        `Video "${d.title}" — status: ${job ? `${job.status} (${Math.round((job.progress ?? 0) * 100)}%: ${job.message ?? ""})` : d.status}`,
        latest ? `Latest version v${latest.number}: ${latest.duration.toFixed(1)}s. Download (link valid ~6h): ${latest.videoUrl}` : "No finished version yet.",
        d.versions.length > 1 ? `Versions: ${d.versions.map((v) => `v${v.number}${v.instruction ? ` (${v.instruction})` : ""}`).join(", ")}` : "",
        lastReply ? `Volt: ${lastReply}` : "",
        d.error ? `Last error: ${d.error}` : "",
        `Editor: ${editor(id)}`,
      ].filter(Boolean);
      return text(lines.join("\n"), {
        project_id: id,
        status: job ? job.status : d.status,
        progress: job?.progress ?? (d.status === "ready" ? 1 : 0),
        download_url: latest?.videoUrl ?? null,
        duration: latest?.duration ?? null,
        versions: d.versions.length,
      });
    }

    case "volt_edit_video": {
      const id = str("project_id");
      const { charged } = await startRevision(user.id, id, { instruction: str("instruction") }, "agent");
      return text(`Volt is making that change${charged ? " (this used 1 video from the plan)" : ""}. Call volt_get_video in a minute to get the new version.`, { project_id: id, status: "queued" });
    }

    case "volt_list_videos": {
      const limit = Math.min(50, Math.max(1, Number(a.limit ?? 10)));
      const rows = await db.select({ id: projects.id, title: projects.title, status: projects.status, updatedAt: projects.updatedAt }).from(projects).where(eq(projects.userId, user.id)).orderBy(desc(projects.updatedAt)).limit(limit);
      if (!rows.length) return text("No videos yet.", { videos: [] });
      return text(rows.map((r) => `- ${r.id}: "${r.title}" — ${r.status}`).join("\n"), { videos: rows.map((r) => ({ project_id: r.id, title: r.title, status: r.status })) });
    }
  }
  throw new HttpError(404, `Unknown tool: ${name}`);
}

async function handle(msg: RpcMessage, user: User, origin: string): Promise<Json | null> {
  const id = msg.id;
  if (id === undefined || id === null) return null; // notification
  const ok = (result: Json) => ({ jsonrpc: "2.0", id, result });
  const err = (code: number, message: string) => ({ jsonrpc: "2.0", id, error: { code, message } });

  switch (msg.method) {
    case "initialize": {
      const requested = String(msg.params?.protocolVersion ?? "");
      return ok({
        protocolVersion: SUPPORTED_VERSIONS.includes(requested) ? requested : SUPPORTED_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "volt", title: "Volt — AI video editor", version: "1.0.0" },
        instructions:
          "Volt turns raw video clips into finished, captioned, beat-synced videos with motion graphics. Use volt_create_video for links, or volt_upload_files + volt_start_video for local files. Editing takes 1-3 minutes: poll volt_get_video every ~20 seconds, then share the download link. Use volt_edit_video for changes.",
      });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: TOOLS });
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      const args = (msg.params?.arguments ?? {}) as Json;
      try {
        return ok(await callTool(name, args, user, origin));
      } catch (e) {
        const message =
          e instanceof HttpError
            ? e.message
            : e instanceof ZodError
              ? `Invalid arguments: ${e.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ")}`
              : "Something went wrong. Please try again.";
        if (!(e instanceof HttpError) && !(e instanceof ZodError)) console.error("[mcp]", e);
        return ok({ content: [{ type: "text", text: message }], isError: true });
      }
    }
    default:
      return err(-32601, `Method not found: ${msg.method}`);
  }
}

export async function POST(req: Request) {
  const url = new URL(req.url);
  const key = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() || url.searchParams.get("key");
  const user = await userFromApiKey(key);
  try {
    rateLimit("mcp", user ? user.id : `ip:${clientIp(req)}`);
  } catch (e) {
    const message = e instanceof HttpError ? e.message : "Too many requests";
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32029, message } }, { status: 429 });
  }
  if (!user) {
    return Response.json(
      { jsonrpc: "2.0", id: null, error: { code: -32001, message: "Unauthorized. Create an API key in Volt → Connections and send it as 'Authorization: Bearer volt_sk_…'." } },
      { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="volt"' } },
    );
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, { status: 400 });
  }
  const origin = (process.env.APP_URL || url.origin).replace(/\/$/, "");
  const batch = (Array.isArray(body) ? body : [body]) as RpcMessage[];
  if (batch.length > 20) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Batch too large (max 20)." } }, { status: 400 });
  const results: Json[] = [];
  for (const m of batch) {
    const r = await handle(m, user, origin);
    if (r) results.push(r);
  }
  if (!results.length) return new Response(null, { status: 202 });
  return Response.json(Array.isArray(body) ? results : results[0]);
}

export async function GET() {
  return new Response("Volt MCP endpoint. Use POST (Streamable HTTP).", { status: 405, headers: { Allow: "POST" } });
}

export async function DELETE() {
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}
