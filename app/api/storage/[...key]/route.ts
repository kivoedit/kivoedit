import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { isLocalStorage, localPath, verifyLocalSignature } from "@/lib/storage";

/**
 * Development-only file server for STORAGE_DRIVER=local. Mimics S3 signed URLs:
 * PUT uploads a file, GET streams it (with Range support so the video player can seek).
 * In production (STORAGE_DRIVER=s3) the browser talks to the bucket (Supabase Storage) directly, and this route
 * returns 404.
 */
export const runtime = "nodejs";

const MAX_UPLOAD_BYTES = 4 * 1024 ** 3;
const TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".m4v": "video/mp4",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac",
  ".jpg": "image/jpeg",
  ".png": "image/png",
};

type Ctx = { params: Promise<{ key: string[] }> };

async function keyFrom(ctx: Ctx) {
  const { key } = await ctx.params;
  return key.map(decodeURIComponent).join("/");
}

export async function PUT(req: Request, ctx: Ctx) {
  if (!isLocalStorage()) return new Response("Not found", { status: 404 });
  const key = await keyFrom(ctx);
  const url = new URL(req.url);
  const ct = url.searchParams.get("ct") ?? "";
  const len = url.searchParams.get("len") ?? "";
  if (url.searchParams.get("op") !== "put" || !verifyLocalSignature("put", key, url.searchParams.get("exp"), url.searchParams.get("sig"), `${ct}\n${len}`)) {
    return new Response("Invalid or expired upload link", { status: 403 });
  }
  const declared = Number(len);
  if (!Number.isInteger(declared) || declared <= 0 || declared > MAX_UPLOAD_BYTES) return new Response("File too large", { status: 413 });
  if (Number(req.headers.get("content-length") ?? declared) !== declared) return new Response("Size doesn't match the upload link", { status: 400 });
  if ((req.headers.get("content-type") ?? "") !== ct) return new Response("Content-Type doesn't match the upload link", { status: 400 });
  if (!req.body) return new Response("Empty body", { status: 400 });

  const dest = localPath(key);
  const tmp = `${dest}.part-${process.pid}-${Date.now()}`;
  await mkdir(path.dirname(dest), { recursive: true });
  try {
    let bytes = 0;
    const cap = new Transform({
      transform(chunk: Buffer, _enc, cb) {
        bytes += chunk.length;
        cb(bytes > declared ? new Error("Upload larger than declared") : null, chunk);
      },
    });
    await pipeline(Readable.fromWeb(req.body as import("node:stream/web").ReadableStream), cap, createWriteStream(tmp));
    if (bytes !== declared) throw new Error("Upload size mismatch");
    await rename(tmp, dest);
  } catch {
    await rm(tmp, { force: true });
    return new Response("Upload failed or didn't match the declared size", { status: 400 });
  }
  return new Response(null, { status: 200 });
}

export async function GET(req: Request, ctx: Ctx) {
  if (!isLocalStorage()) return new Response("Not found", { status: 404 });
  const key = await keyFrom(ctx);
  const url = new URL(req.url);
  const dn = url.searchParams.get("dn") ?? "";
  if (url.searchParams.get("op") !== "get" || !verifyLocalSignature("get", key, url.searchParams.get("exp"), url.searchParams.get("sig"), dn)) {
    return new Response("Invalid or expired link", { status: 403 });
  }
  const file = localPath(key);
  let size: number;
  try {
    size = (await stat(file)).size;
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const headers: Record<string, string> = {
    "Content-Type": TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
  };
  if (dn) headers["Content-Disposition"] = `attachment; filename="${dn.replace(/"/g, "")}"`;

  const range = req.headers.get("range")?.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    let start = range[1] ? Number(range[1]) : 0;
    let end = range[2] ? Number(range[2]) : size - 1;
    if (!range[1] && range[2]) {
      start = Math.max(0, size - Number(range[2]));
      end = size - 1;
    }
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    end = Math.min(end, size - 1);
    const stream = createReadStream(file, { start, end });
    return new Response(Readable.toWeb(stream) as ReadableStream, {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
    });
  }
  return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, { status: 200, headers: { ...headers, "Content-Length": String(size) } });
}
