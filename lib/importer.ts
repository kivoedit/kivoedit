import dns from "node:dns";
import { lookup } from "node:dns/promises";
import { createWriteStream } from "node:fs";
import http, { type IncomingMessage } from "node:http";
import https from "node:https";
import { mkdir, rm, stat } from "node:fs/promises";
import { isIP } from "node:net";
import path from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { runCommand } from "@/engine/ffmpeg";

/** Import a video from a link. Errors are user-facing messages. */
export class ImportError extends Error {}

const PLATFORM_HOSTS = ["youtube.com", "youtu.be", "tiktok.com", "instagram.com", "x.com", "twitter.com", "facebook.com", "fb.watch", "vimeo.com", "twitch.tv", "reddit.com", "linkedin.com", "snapchat.com"];

export interface ParsedLink {
  url: string;
  kind: "direct" | "drive" | "dropbox" | "platform";
  host: string;
  name: string;
}

export function parseVideoLink(raw: string): ParsedLink {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    throw new ImportError("That doesn't look like a link.");
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new ImportError("Only http(s) links are supported.");
  if (u.username || u.password) throw new ImportError("Links with passwords in them aren't supported.");
  const host = u.hostname.toLowerCase().replace(/^www\./, "");

  const drive = u.href.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([\w-]{10,})/);
  if (drive) {
    return { url: `https://drive.usercontent.google.com/download?id=${drive[1]}&export=download&confirm=t`, kind: "drive", host, name: `drive-${drive[1]!.slice(0, 8)}.mp4` };
  }
  if (host === "dropbox.com" || host.endsWith(".dropbox.com")) {
    u.searchParams.set("dl", "1");
    return { url: u.href, kind: "dropbox", host, name: decodeURIComponent(path.basename(u.pathname)) || "dropbox-video.mp4" };
  }
  if (PLATFORM_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) {
    return { url: u.href, kind: "platform", host, name: `${host.split(".")[0]}-video.mp4` };
  }
  const base = decodeURIComponent(path.basename(u.pathname));
  return { url: u.href, kind: "direct", host, name: base && base.includes(".") ? base.slice(0, 120) : "linked-video.mp4" };
}

export const platformImportEnabled = () => Boolean(process.env.YTDLP_PATH);

export function isPrivateIp(ip: string): boolean {
  ip = ip.toLowerCase();
  // IPv4-mapped IPv6, dotted (::ffff:127.0.0.1) or hex (::ffff:7f00:1) form
  const mapped = ip.match(/^(?:0{0,4}:){0,5}:?ffff:(.+)$/);
  if (mapped) {
    const rest = mapped[1]!;
    if (isIP(rest) === 4) ip = rest;
    else {
      const hex = rest.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
      if (hex) {
        const hi = parseInt(hex[1]!, 16);
        const lo = parseInt(hex[2]!, 16);
        ip = `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
      }
    }
  }
  if (isIP(ip) === 4) {
    const [a, b, c] = ip.split(".").map(Number) as [number, number, number];
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) || (a === 198 && (b === 18 || b === 19)) || (a === 192 && b === 0 && (c === 0 || c === 2))
    );
  }
  if (isIP(ip) !== 6) return true;
  return (
    ip === "::1" || ip === "::" || /^f[cd]/.test(ip) || /^fe[89ab]/.test(ip) || ip.startsWith("ff") ||
    ip.startsWith("64:ff9b:") || ip.startsWith("2002:") || ip.startsWith("::") // NAT64, 6to4, IPv4-compatible
  );
}

const allowPrivate = () => process.env.ALLOW_PRIVATE_URLS === "true" && process.env.NODE_ENV !== "production";

/**
 * DNS lookup used for the actual connection: every address is checked at connect time, so a hostname can't pass the
 * check with a public IP and then connect to a private one (DNS rebinding).
 */
function safeLookup(hostname: string, options: dns.LookupOptions, callback: (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family?: number) => void) {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 4);
    const list = addresses as dns.LookupAddress[];
    if (!list.length) return callback(Object.assign(new Error("No addresses"), { code: "ENOTFOUND" }), "", 4);
    if (!allowPrivate() && list.some((a) => isPrivateIp(a.address))) return callback(new ImportError("That link points to a private network address."), "", 4);
    if (options.all) return callback(null, list);
    callback(null, list[0]!.address, list[0]!.family);
  });
}

function get(url: URL, signal: AbortSignal): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const mod = url.protocol === "https:" ? https : http;
    const req = mod.get(url, { lookup: safeLookup as never, signal, timeout: 60_000, headers: { "User-Agent": "KivoEditImporter/1.0", Accept: "video/*,*/*;q=0.8" } }, resolve);
    req.on("timeout", () => req.destroy(new ImportError("The link stopped responding.")));
    req.on("error", reject);
  });
}

/** Block links that resolve to private/internal addresses (SSRF protection). Dev can opt out with ALLOW_PRIVATE_URLS=true. */
export async function assertPublicUrl(url: URL): Promise<void> {
  if (allowPrivate()) return;
  if (url.port && !["80", "443", "8080", "8443"].includes(url.port)) throw new ImportError("Links on unusual ports aren't supported.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map((a) => a.address);
  if (!addresses.length) throw new ImportError("Couldn't reach that link.");
  if (addresses.some(isPrivateIp)) throw new ImportError("That link points to a private network address.");
}

export async function downloadLink(link: ParsedLink, dest: string, opts: { maxBytes: number; onProgress?: (bytes: number, total: number | null) => void }): Promise<{ size: number }> {
  await mkdir(path.dirname(dest), { recursive: true });
  if (link.kind === "platform") return downloadPlatform(link, dest, opts.maxBytes);

  let url = new URL(link.url);
  const signal = AbortSignal.timeout(15 * 60_000);
  for (let hop = 0; hop < 6; hop++) {
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new ImportError("The link redirected somewhere unsupported.");
    await assertPublicUrl(url);
    let res: IncomingMessage;
    try {
      res = await get(url, signal);
    } catch (e) {
      throw e instanceof ImportError ? e : new ImportError("Couldn't reach that link.");
    }
    const status = res.statusCode ?? 0;
    if (status >= 300 && status < 400) {
      res.resume();
      const loc = res.headers.location;
      if (!loc) throw new ImportError("The link redirected nowhere.");
      url = new URL(loc, url);
      continue;
    }
    if (status < 200 || status >= 300) {
      res.resume();
      throw new ImportError(`The link returned an error (${status}). Make sure it's public.`);
    }
    const type = String(res.headers["content-type"] ?? "").toLowerCase();
    if (type.includes("text/html")) {
      res.resume();
      throw new ImportError(
        link.kind === "drive"
          ? "Google Drive didn't return the video. Set sharing to “Anyone with the link” and try again."
          : "That link opens a web page, not a video file. Use a direct link to the video, or upload the file.",
      );
    }
    const total = Number(res.headers["content-length"] ?? 0) || null;
    if (total && total > opts.maxBytes) {
      res.destroy();
      throw new ImportError("That video is larger than 4 GB.");
    }
    let bytes = 0;
    const counter = new Transform({
      transform(chunk: Buffer, _enc, cb) {
        bytes += chunk.length;
        if (bytes > opts.maxBytes) return cb(new ImportError("That video is larger than 4 GB."));
        opts.onProgress?.(bytes, total);
        cb(null, chunk);
      },
    });
    try {
      await pipeline(res, counter, createWriteStream(dest));
    } catch (e) {
      await rm(dest, { force: true });
      throw e instanceof ImportError ? e : new ImportError("The download was interrupted. Please try again.");
    }
    return { size: bytes };
  }
  throw new ImportError("Too many redirects.");
}

/** YouTube/TikTok/Instagram etc. via yt-dlp, only if installed (YTDLP_PATH). Users must own or have rights to the video. */
async function downloadPlatform(link: ParsedLink, dest: string, maxBytes: number): Promise<{ size: number }> {
  const bin = process.env.YTDLP_PATH;
  if (!bin) throw new ImportError(`Links from ${link.host} aren't enabled yet. Download the video and upload the file instead.`);
  await assertPublicUrl(new URL(link.url));
  try {
    await runCommand(
      bin,
      ["--no-playlist", "--no-warnings", "-f", "bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[height<=1080]/b", "--merge-output-format", "mp4", "--max-filesize", String(maxBytes), "-o", dest, link.url],
      { timeoutMs: 20 * 60_000 },
    );
  } catch {
    throw new ImportError(`Couldn't download that ${link.host} video. It may be private or region-locked.`);
  }
  const st = await stat(dest).catch(() => null);
  if (!st) throw new ImportError("Couldn't download that video.");
  return { size: st.size };
}
