/**
 * Makes sure the local database is running before development starts (`npm run dev` and `npm run worker` run this
 * first). Docker Desktop on Windows and macOS is often not running (after a restart, or it quit), which shows up later
 * as ECONNREFUSED, a signed-out app and failed edits. This starts Docker Desktop when needed, waits for it, then starts
 * the database from docker-compose.yml and waits until it is healthy. It never blocks development: without Docker it
 * only prints what to do.
 *
 *   npm run services:up        (SKIP_SERVICES=1 turns the automatic run off)
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const run = (cmd: string, args: string[]) => spawnSync(cmd, args, { encoding: "utf8" });
const dockerRunning = () => run("docker", ["info", "--format", "{{.ServerVersion}}"]).status === 0;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Where Docker Desktop is installed, on the systems where it can be started from here. */
function desktopApp(): string | null {
  if (process.platform === "win32") {
    const exe = path.join(process.env.ProgramFiles ?? "C:\\Program Files", "Docker", "Docker", "Docker Desktop.exe");
    return existsSync(exe) ? exe : null;
  }
  if (process.platform === "darwin") return existsSync("/Applications/Docker.app") ? "/Applications/Docker.app" : null;
  return null;
}

async function main() {
  if (process.env.SKIP_SERVICES === "1" || process.env.NODE_ENV === "production") return;
  if (run("docker", ["--version"]).status !== 0) {
    console.warn("[services] Docker isn't installed: start Postgres yourself and point DATABASE_URL at it.");
    return;
  }
  if (!dockerRunning()) {
    const app = desktopApp();
    if (!app) {
      console.warn("[services] Docker isn't running. Start it, then run `npm run services:up`.");
      return;
    }
    console.log("[services] Starting Docker Desktop...");
    const child = process.platform === "darwin" ? spawn("open", ["-a", app], { detached: true, stdio: "ignore" }) : spawn(app, [], { detached: true, stdio: "ignore" });
    child.unref();
    const deadline = Date.now() + 150_000;
    while (!dockerRunning()) {
      if (Date.now() > deadline) {
        console.warn("[services] Docker Desktop didn't start within 2.5 minutes. Open it yourself, then run `npm run services:up`.");
        return;
      }
      await sleep(2000);
    }
  }
  const up = run("docker", ["compose", "up", "-d", "--wait"]);
  if (up.status === 0) console.log("[services] Database is up.");
  else console.warn(`[services] Couldn't start the database: ${(up.stderr || up.stdout || "").trim().split("\n").pop()}`);
}

await main();
