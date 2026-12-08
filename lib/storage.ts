import { createHmac, timingSafeEqual } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rm, stat, copyFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { DeleteObjectsCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { withJob } from "@/engine/abort";

/**
 * File storage with two drivers:
 * - local: files on disk under .volt/storage, served through signed URLs by /api/storage/* (development)
 * - s3:    any S3-compatible bucket, e.g. Cloudflare R2 (production). Browser uploads go straight to the bucket.
 * Both expose the same signed-URL flow, so the browser and worker code is identical.
 */
export interface Storage {
  /** Signed upload URL. The exact byte size is part of the signature, so the client can't upload more than it declared. */
  presignPut(key: string, contentType: string, size: number, expiresSec?: number): Promise<string>;
  presignGet(key: string, opts?: { expiresSec?: number; downloadName?: string }): Promise<string>;
  putFile(key: string, file: string, contentType: string): Promise<void>;
  getToFile(key: string, file: string): Promise<void>;
  size(key: string): Promise<number | null>;
  deletePrefix(prefix: string): Promise<void>;
}

const KEY_RE = /^[A-Za-z0-9_\-./]+$/;
export function assertKey(key: string) {
  if (!KEY_RE.test(key) || key.includes("..") || key.startsWith("/")) throw new Error(`Invalid storage key: ${key}`);
}

/* ---------------- local driver ---------------- */

export const localRoot = () => path.resolve(/*turbopackIgnore: true*/ process.env.VOLT_WORK_DIR || ".volt", "storage");
const appUrl = () => (process.env.APP_URL || "http://localhost:3100").replace(/\/$/, "");

function sign(op: string, key: string, exp: number, extra = "") {
  const secret = process.env.STORAGE_SIGNING_SECRET || process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("STORAGE_SIGNING_SECRET is not set");
  return createHmac("sha256", secret).update(`${op}\n${key}\n${exp}\n${extra}`).digest("base64url");
}

/** Used by the /api/storage route to check a local signed URL. */
export function verifyLocalSignature(op: string, key: string, exp: string | null, sig: string | null, extra = ""): boolean {
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  const expected = Buffer.from(sign(op, key, Number(exp), extra));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export const localPath = (key: string) => {
  assertKey(key);
  return path.join(localRoot(), ...key.split("/"));
};

const localDriver: Storage = {
  async presignPut(key, contentType, size, expiresSec = 3600) {
    assertKey(key);
    const exp = Math.floor(Date.now() / 1000) + expiresSec;
    const q = new URLSearchParams({ op: "put", exp: String(exp), ct: contentType, len: String(size), sig: sign("put", key, exp, `${contentType}\n${size}`) });
    return `${appUrl()}/api/storage/${key}?${q}`;
  },
  async presignGet(key, opts = {}) {
    assertKey(key);
    const exp = Math.floor(Date.now() / 1000) + (opts.expiresSec ?? 3600);
    const dn = opts.downloadName ?? "";
    const q = new URLSearchParams({ op: "get", exp: String(exp), sig: sign("get", key, exp, dn) });
    if (dn) q.set("dn", dn);
    return `${appUrl()}/api/storage/${key}?${q}`;
  },
  async putFile(key, file) {
    const dest = localPath(key);
    await mkdir(path.dirname(dest), { recursive: true });
    await copyFile(file, dest);
  },
  async getToFile(key, file) {
    await mkdir(path.dirname(file), { recursive: true });
    await copyFile(localPath(key), file);
  },
  async size(key) {
    try {
      return (await stat(localPath(key))).size;
    } catch {
      return null;
    }
  },
  async deletePrefix(prefix) {
    assertKey(prefix);
    await rm(path.join(localRoot(), ...prefix.split("/")), { recursive: true, force: true });
  },
};

/* ---------------- S3 / R2 driver ---------------- */

let s3: S3Client | null = null;
const client = () =>
  (s3 ??= new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: true,
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "", secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "" },
    // Without these a stalled connection waits forever: 10 s to connect, a minute of silence on the socket, and a
    // 30-minute ceiling on any one request (a 4 GB transfer on a slow link).
    requestHandler: { connectionTimeout: 10_000, socketTimeout: 60_000, requestTimeout: 30 * 60_000, throwOnRequestTimeout: true },
  }));
/** Quick calls (HEAD, list, delete) give up after 30 s; every call also stops with the running job (engine/abort.ts). */
const quick = () => ({ abortSignal: withJob(AbortSignal.timeout(30_000)) });
const transfer = () => ({ abortSignal: withJob() });
const bucket = () => {
  const b = process.env.S3_BUCKET;
  if (!b) throw new Error("S3_BUCKET is not set");
  return b;
};

const s3Driver: Storage = {
  async presignPut(key, contentType, size, expiresSec = 3600) {
    assertKey(key);
    return getSignedUrl(client(), new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType, ContentLength: size }), {
      expiresIn: expiresSec,
      signableHeaders: new Set(["content-length", "content-type"]),
    });
  },
  async presignGet(key, opts = {}) {
    assertKey(key);
    const disposition = opts.downloadName ? `attachment; filename="${opts.downloadName.replace(/"/g, "")}"` : undefined;
    return getSignedUrl(client(), new GetObjectCommand({ Bucket: bucket(), Key: key, ResponseContentDisposition: disposition }), {
      expiresIn: opts.expiresSec ?? 3600,
    });
  },
  async putFile(key, file, contentType) {
    const { size } = await stat(file);
    await client().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: createReadStream(file), ContentLength: size, ContentType: contentType }), transfer());
  },
  async getToFile(key, file) {
    await mkdir(path.dirname(file), { recursive: true });
    const signal = withJob();
    const res = await client().send(new GetObjectCommand({ Bucket: bucket(), Key: key }), { abortSignal: signal });
    await pipeline(res.Body as Readable, createWriteStream(file), signal ? { signal } : {});
  },
  async size(key) {
    try {
      const res = await client().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }), quick());
      return res.ContentLength ?? 0;
    } catch {
      return null;
    }
  },
  async deletePrefix(prefix) {
    assertKey(prefix);
    let token: string | undefined;
    do {
      const list = await client().send(new ListObjectsV2Command({ Bucket: bucket(), Prefix: prefix, ContinuationToken: token }), quick());
      const keys = (list.Contents ?? []).map((o) => ({ Key: o.Key! }));
      if (keys.length) {
        // DeleteObjects answers 200 even when some keys weren't deleted; those are listed in Errors.
        const res = await client().send(new DeleteObjectsCommand({ Bucket: bucket(), Delete: { Objects: keys, Quiet: true } }), quick());
        if (res.Errors?.length) throw new Error(`Storage kept ${res.Errors.length} of ${keys.length} files under ${prefix} (${res.Errors[0]?.Code ?? "error"}: ${res.Errors[0]?.Message ?? ""})`);
      }
      token = list.IsTruncated ? list.NextContinuationToken : undefined;
    } while (token);
  },
};

export const storage: Storage = process.env.STORAGE_DRIVER === "s3" ? s3Driver : localDriver;
export const isLocalStorage = () => process.env.STORAGE_DRIVER !== "s3";
