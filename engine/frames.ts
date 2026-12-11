import { execFile } from "node:child_process";
import { jobSignal } from "./abort";
import { config } from "./config";

/** Long side of a frame shown to an AI (agents over MCP and KivoEdit's own editor): enough to read text and faces. */
export const FRAME_SIZE = 640;

/** One JPEG of `src` (a file or a link) at `t` seconds, its long side FRAME_SIZE pixels. */
export function grabFrame(src: string, t: number): Promise<Buffer> {
  const scale = `scale='if(gt(iw,ih),${FRAME_SIZE},-2)':'if(gt(iw,ih),-2,${FRAME_SIZE})'`;
  // Our own render or upload, read from disk or through a short-lived signed link: nothing else may be opened.
  const allowed = /^https:/.test(src) ? "https,tls,tcp" : /^http:/.test(src) ? "http,tcp" : "file";
  const args = ["-hide_banner", "-nostdin", "-loglevel", "error", "-protocol_whitelist", allowed, "-ss", t.toFixed(3), "-i", src, "-frames:v", "1", "-vf", scale, "-q:v", "5", "-f", "image2pipe", "-vcodec", "mjpeg", "pipe:1"];
  return new Promise((resolve, reject) => {
    execFile(config.ffmpeg, args, { encoding: "buffer", maxBuffer: 8 * 1024 * 1024, timeout: 20_000, windowsHide: true, signal: jobSignal() }, (err, stdout) => {
      if (err || !stdout?.length) reject(err ?? new Error("no frame"));
      else resolve(stdout);
    });
  });
}
