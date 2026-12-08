import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, rename, rm, utimes, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * The render cache: files that are slow to make and come out the same from the same inputs (the person's matte for an
 * edit's cut, so far), kept from one version of a project to the next. The worker gives each project its own folder
 * (work/<project>/cache): it goes when the project or the account is deleted, and entries nobody used for a while are
 * swept by age (lib/retention.ts). Without a folder, the job's own one is used and nothing is reused.
 *
 * An entry is named by a hash of everything it depends on (keyOf), so a changed input simply misses. Its JSON file is
 * written last: an entry whose JSON exists is complete.
 */

/** Short hash naming a cache entry. */
export const keyOf = (value: unknown): string => createHash("sha1").update(JSON.stringify(value)).digest("hex").slice(0, 16);

/** An entry's files, marked as used (the sweep goes by modification time); null when any is missing. */
export async function fromCache(dir: string, names: string[]): Promise<string[] | null> {
  const files = names.map((n) => path.join(dir, n));
  if (!files.every((f) => existsSync(f))) return null;
  const now = new Date();
  await Promise.all(files.map((f) => utimes(f, now, now).catch(() => undefined)));
  return files;
}

/** Read a cached JSON file, or null when it is missing or unreadable. */
export async function readCachedJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch {
    return null;
  }
}

/** Move a finished file into the cache under `name` (copied when it can't be moved); returns its new path. */
export async function fileIntoCache(dir: string, name: string, file: string): Promise<string> {
  const dest = path.join(dir, name);
  if (path.resolve(file) === path.resolve(dest)) return dest;
  await mkdir(dir, { recursive: true });
  const part = `${dest}.part`;
  try {
    await rename(file, part);
  } catch {
    await copyFile(file, part);
    await rm(file, { force: true });
  }
  await rename(part, dest);
  return dest;
}

/** Write an entry's JSON last, all at once. */
export async function jsonIntoCache(dir: string, name: string, value: unknown): Promise<void> {
  await mkdir(dir, { recursive: true });
  const dest = path.join(dir, name);
  await writeFile(`${dest}.part`, JSON.stringify(value), "utf8");
  await rename(`${dest}.part`, dest);
}
