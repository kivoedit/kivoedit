import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { config } from "../engine/config";

/**
 * Live setup checks: every integration KivoEdit needs, tested with a free, read-only call using the keys in the
 * environment. Used by `npm run check`, the `npm run setup` wizard and the development Setup page.
 * Nothing here changes any account, and no secret is ever returned — only whether it works.
 */
export type CheckStatus = "ok" | "missing" | "error" | "warn";
export interface CheckResult {
  id: string;
  name: string;
  /** "launch" = needed before real users; "optional" = nice to have. */
  need: "launch" | "optional";
  status: CheckStatus;
  detail: string;
  fix?: string;
  href?: string;
  envs: string[];
  /** The key itself was accepted; only a related setting (e.g. the model name) needs changing. */
  keyOk?: boolean;
  /** Setting changes that would fix it (never secrets), e.g. { GROQ_PLANNER_MODEL: "…" }. */
  suggest?: Record<string, string>;
}

const T = 9000;
const env = (k: string) => (process.env[k] ?? "").trim();

async function get(url: string, headers: Record<string, string>): Promise<{ status: number; body: string }> {
  try {
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(T) });
    return { status: r.status, body: await r.text() };
  } catch (e) {
    return { status: 0, body: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * Claude, the main AI: the key and each model an edit uses, looked up with the free, read-only models endpoint.
 * Without it Groq does the AI work (the fallback), so a missing key only blocks launch when Groq is missing too.
 */
export async function checkClaude(): Promise<CheckResult> {
  const base = { id: "claude", name: "Claude — AI editing and clip viewing", need: "launch" as const, envs: ["ANTHROPIC_API_KEY", "ANTHROPIC_WORKSPACE_ID", "CLAUDE_PLANNER_MODEL", "CLAUDE_VISION_MODEL", "CLAUDE_PRO_MODEL"], href: "https://console.anthropic.com/settings/keys" };
  const key = config.anthropicKey;
  if (!key)
    return {
      ...base,
      status: env("GROQ_API_KEY") ? "warn" : "missing",
      detail: env("GROQ_API_KEY") ? "No key — Groq views the clips and plans the edits (the backup AI)." : "No key — edits use KivoEdit's basic rules (no AI viewing, shot picks, hooks or graphics).",
      fix: "Create a key at console.anthropic.com (Settings → API keys) and paste it as ANTHROPIC_API_KEY.",
    };
  const models = [...new Set([config.claudePlannerModel, config.claudeVisionModel, config.claudeProModel, config.claudeEditorModel].filter((m) => m && m !== "off"))];
  if (!models.length) return { ...base, status: "warn", detail: "Key set, but CLAUDE_PLANNER_MODEL, CLAUDE_VISION_MODEL and CLAUDE_PRO_MODEL are all off, so Groq does the AI work." };
  const sdk = await import("@anthropic-ai/sdk");
  const workspace = config.anthropicWorkspace;
  const client = new sdk.default({ apiKey: key, authToken: null, maxRetries: 0, timeout: T, ...(workspace ? { defaultHeaders: { "anthropic-workspace-id": workspace } } : {}) });
  const missing: string[] = [];
  for (const id of models) {
    try {
      await client.models.retrieve(id);
    } catch (e) {
      if (e instanceof sdk.AuthenticationError || e instanceof sdk.PermissionDeniedError)
        return { ...base, status: "error", detail: "Anthropic rejected this key.", fix: "Create a new key at console.anthropic.com and paste it again (no quotes or spaces)." };
      if (e instanceof sdk.NotFoundError) {
        missing.push(id);
        continue;
      }
      if (e instanceof sdk.BadRequestError && /workspace/i.test(e.message))
        return {
          ...base,
          status: "error",
          detail: workspace ? "Anthropic doesn't accept ANTHROPIC_WORKSPACE_ID for this key." : "This key isn't scoped to a workspace (an sk-ant-usr… key).",
          fix: workspace
            ? "Copy the workspace ID (wrkspc_…) again from console.anthropic.com → Settings → Workspaces."
            : "Set ANTHROPIC_WORKSPACE_ID to a workspace ID (console.anthropic.com → Settings → Workspaces), or use a key created inside a workspace (sk-ant-api03…).",
        };
      return { ...base, status: "error", detail: e instanceof sdk.APIError && e.status ? `Anthropic answered ${e.status}.` : `Couldn't reach Anthropic (${(e instanceof Error ? e.message : String(e)).slice(0, 80)}).` };
    }
  }
  if (missing.length)
    return { ...base, status: "warn", keyOk: true, detail: `Key works, but this account doesn't list ${missing.join(", ")}.`, fix: "Set CLAUDE_PLANNER_MODEL, CLAUDE_VISION_MODEL or CLAUDE_PRO_MODEL to a model listed at docs.anthropic.com/en/docs/about-claude/models." };
  return { ...base, status: "ok", detail: `Key works. ${models.join(", ")} ${models.length === 1 ? "is" : "are"} available.` };
}

export async function checkGroq(): Promise<CheckResult> {
  const base = { id: "groq", name: "Groq — captions, and the backup AI", need: "launch" as const, envs: ["GROQ_API_KEY", "GROQ_PLANNER_MODEL", "VISION_MODEL"], href: "https://console.groq.com/keys" };
  const key = env("GROQ_API_KEY");
  if (!key)
    return {
      ...base,
      status: "missing",
      detail: config.anthropicKey
        ? "No key — videos get no captions (Groq's Whisper writes them from the speech), and nothing takes over when Claude is busy."
        : "No key — edits use KivoEdit's basic rules (no AI viewing, shot picks, hooks or graphics) and get no captions.",
      fix: "Create a key at console.groq.com/keys and paste it as GROQ_API_KEY.",
    };
  const r = await get("https://api.groq.com/openai/v1/models", { Authorization: `Bearer ${key}` });
  if (r.status === 200) {
    // The three models an edit uses: the planner, the vision model that views the clips, and Whisper for captions.
    const wanted = [config.groqPlannerModel, ...(config.visionModel === "off" ? [] : [config.visionModel]), "whisper-large-v3-turbo"];
    const missing = wanted.filter((id) => !r.body.includes(`"${id}"`));
    if (missing.length)
      return { ...base, status: "warn", keyOk: true, detail: `Key works, but this account doesn't list ${missing.join(", ")}.`, fix: "Set GROQ_PLANNER_MODEL or VISION_MODEL to a model listed at console.groq.com/docs/models." };
    return { ...base, status: "ok", detail: `Key works. ${wanted.join(", ")} are available.` };
  }
  if (r.status === 401 || r.status === 403) return { ...base, status: "error", detail: "Groq rejected this key.", fix: "Create a new key at console.groq.com/keys and paste it again (no quotes or spaces)." };
  return { ...base, status: "error", detail: r.status ? `Groq answered ${r.status}.` : `Couldn't reach Groq (${r.body.slice(0, 80)}).` };
}

const WHOP_PLANS = [...["AGENT", "CREATOR", "PRO"].flatMap((p) => ["MONTHLY", "YEARLY"].map((i) => `WHOP_PLAN_${p}_${i}`)), "WHOP_PLAN_TRIAL"];

export async function checkWhop(): Promise<CheckResult> {
  const base = { id: "whop", name: "Whop — payments and the paywall", need: "launch" as const, envs: ["WHOP_API_KEY", "WHOP_WEBHOOK_SECRET", ...WHOP_PLANS], href: "https://whop.com/dashboard/developer" };
  const key = env("WHOP_API_KEY");
  const ids = WHOP_PLANS.filter((k) => env(k)).map((k) => [k, env(k)] as const);
  if (!key) return { ...base, status: "missing", detail: "No key — upgrades are switched off (development uses the plan switch).", fix: "See docs/LAUNCH.md step 3: create the products and plans in Whop, then add the key, webhook secret and plan IDs." };
  if (!env("WHOP_WEBHOOK_SECRET")) return { ...base, status: "error", detail: "WHOP_WEBHOOK_SECRET is missing — paid plans would never activate.", fix: "Add a webhook in Whop pointing at <APP_URL>/api/webhooks/whop and paste its secret." };
  if (!ids.length) return { ...base, status: "warn", detail: "Key set, but no plan IDs (WHOP_PLAN_*) yet.", fix: "Paste the plan IDs for Agent, Creator and Pro (monthly and yearly) from the Whop dashboard." };
  try {
    const { WhopClient, WhopEnvironment } = await import("@whop/sdk");
    const client = new WhopClient({ token: key, environment: env("WHOP_ENVIRONMENT") === "sandbox" ? WhopEnvironment.Sandbox : WhopEnvironment.Production });
    const bad: string[] = [];
    for (const [k, id] of ids) {
      try {
        await client.variants.retrieve({ id });
      } catch {
        bad.push(k);
      }
    }
    const missing = WHOP_PLANS.filter((k) => !env(k));
    if (bad.length) return { ...base, status: "error", detail: `Whop doesn't recognise: ${bad.join(", ")}.`, fix: "Copy each plan's ID again from the Whop dashboard (and check WHOP_ENVIRONMENT matches where you created them)." };
    return { ...base, status: missing.length ? "warn" : "ok", detail: missing.length ? `Key and ${ids.length} plan IDs work; not set yet: ${missing.join(", ")}.` : "Key, webhook secret and all 6 plan IDs work." };
  } catch (e) {
    return { ...base, status: "error", detail: `Whop check failed: ${(e instanceof Error ? e.message : String(e)).slice(0, 120)}` };
  }
}

export async function checkResend(): Promise<CheckResult> {
  const base = { id: "resend", name: "Resend — sign-in emails", need: "launch" as const, envs: ["RESEND_API_KEY", "EMAIL_FROM"], href: "https://resend.com/api-keys" };
  const key = env("RESEND_API_KEY");
  if (!key) return { ...base, status: "missing", detail: "No key — sign-in links are only printed in the server log (fine for development).", fix: "Create a key at resend.com, verify your domain, then set RESEND_API_KEY and EMAIL_FROM." };
  const r = await get("https://api.resend.com/domains", { Authorization: `Bearer ${key}` });
  if (r.status === 401 || r.status === 403) return { ...base, status: "error", detail: "Resend rejected this key." };
  if (r.status !== 200) return { ...base, status: "error", detail: r.status ? `Resend answered ${r.status}.` : "Couldn't reach Resend." };
  const from = env("EMAIL_FROM").match(/@([^>\s]+)/)?.[1]?.toLowerCase();
  let domains: Array<{ name: string; status: string }> = [];
  try {
    domains = (JSON.parse(r.body) as { data?: Array<{ name: string; status: string }> }).data ?? [];
  } catch {
    /* keep empty */
  }
  const d = domains.find((x) => x.name.toLowerCase() === from);
  if (!from) return { ...base, status: "warn", detail: "Key works; EMAIL_FROM isn't set.", fix: 'Set EMAIL_FROM, e.g. "KivoEdit <login@yourdomain.com>".' };
  if (!d) return { ...base, status: "warn", detail: `Key works, but ${from} isn't added in Resend.`, fix: `Add and verify ${from} in Resend → Domains.` };
  return { ...base, status: d.status === "verified" ? "ok" : "warn", detail: d.status === "verified" ? `Key works; ${from} is verified.` : `Key works; ${from} is ${d.status} (add the DNS records Resend shows).` };
}

const S3_SETTINGS = ["S3_ENDPOINT", "S3_REGION", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"];

export async function checkStorage(): Promise<CheckResult> {
  const base = { id: "storage", name: "Cloudflare R2 — video storage", need: "launch" as const, envs: ["STORAGE_DRIVER", ...S3_SETTINGS], href: "https://dash.cloudflare.com/?to=/:account/r2/overview" };
  if (env("STORAGE_DRIVER") !== "s3")
    return { ...base, status: process.env.NODE_ENV === "production" ? "error" : "warn", detail: "Using local disk (.volt/storage) — fine for development, not for a server.", fix: "Create a private Cloudflare R2 bucket and an R2 API token (Object Read & Write), then set STORAGE_DRIVER=s3 and the S3_* values (docs/DEPLOY.md, step 4)." };
  const missing = S3_SETTINGS.filter((k) => !env(k));
  if (missing.length) return { ...base, status: "error", detail: `Missing ${missing.join(", ")}.` };
  try {
    // The app's own client (path-style, the region, no upload checksums), so this tests what uploads will use.
    const [{ HeadBucketCommand }, { makeS3Client }] = await Promise.all([import("@aws-sdk/client-s3"), import("./storage")]);
    await makeS3Client().send(new HeadBucketCommand({ Bucket: env("S3_BUCKET") }), { abortSignal: AbortSignal.timeout(T) });
    return { ...base, status: "ok", detail: `Bucket ${env("S3_BUCKET")} is reachable.` };
  } catch (e) {
    return { ...base, status: "error", detail: `Can't open bucket ${env("S3_BUCKET")}: ${(e instanceof Error ? e.name : "error").slice(0, 60)}.`, fix: "Check the endpoint (https://<account-id>.r2.cloudflarestorage.com), S3_REGION=auto, the bucket name and the R2 token's access key and secret." };
  }
}

/**
 * Google sign-in keys, tested live: exchanging a deliberately fake code makes Google check the client ID and secret
 * first — "invalid_grant" means they're right, "invalid_client" means they're wrong. Nothing is created or changed.
 */
export async function checkGoogle(): Promise<CheckResult> {
  const appUrl = (env("APP_URL") || env("BETTER_AUTH_URL") || "http://localhost:3100").replace(/\/$/, "");
  const redirect = `${appUrl}/api/auth/callback/google`;
  const base = { id: "google", name: "Google sign-in", need: "optional" as const, envs: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"], href: "https://console.cloud.google.com/apis/credentials" };
  const id = env("GOOGLE_CLIENT_ID");
  const secret = env("GOOGLE_CLIENT_SECRET");
  if (!id || !secret) return { ...base, status: "missing", detail: "Not set — people sign in with email links only.", fix: `Create an OAuth client (Web application) with the redirect URI ${redirect}.` };
  try {
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: id, client_secret: secret, code: "volt-setup-check", grant_type: "authorization_code", redirect_uri: redirect }),
      signal: AbortSignal.timeout(T),
    });
    const err = String(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "");
    if (err === "invalid_grant") return { ...base, status: "ok", detail: "Client ID and secret work." };
    if (err === "invalid_client" || err === "unauthorized_client") return { ...base, status: "error", detail: "Google rejected this client ID or secret.", fix: "Copy both again from Google Cloud → APIs & Services → Credentials (OAuth 2.0 Client IDs)." };
    if (err === "redirect_uri_mismatch") return { ...base, status: "warn", detail: `Keys work, but ${redirect} isn't an authorised redirect URI.`, fix: `Add ${redirect} under Authorised redirect URIs on the OAuth client.` };
    return { ...base, status: "warn", detail: `Google answered "${err || r.status}".` };
  } catch {
    return { ...base, status: "warn", detail: "Couldn't reach Google to test the keys." };
  }
}

function checkMusic(): CheckResult {
  const dir = path.resolve(/*turbopackIgnore: true*/ env("MUSIC_DIR") || "assets/music");
  let real = 0;
  try {
    const m = JSON.parse(readFileSync(/*turbopackIgnore: true*/ path.join(dir, "manifest.json"), "utf8")) as { tracks?: Array<{ file: string; license?: string; devOnly?: boolean }> };
    real = (m.tracks ?? []).filter((t) => !t.devOnly && !/development only|test signal/i.test(t.license ?? "") && existsSync(/*turbopackIgnore: true*/ path.join(dir, t.file))).length;
  } catch {
    /* no manifest */
  }
  return {
    id: "music",
    name: "Music library",
    need: "optional",
    envs: ["MUSIC_DIR"],
    status: real ? "ok" : "missing",
    detail: real ? `${real} licensed track${real === 1 ? "" : "s"}.` : "No licensed tracks — edits keep the clips' own sound.",
    fix: real ? undefined : "Add tracks you're licensed to use to assets/music with a manifest.json entry (see docs/COSTS.md).",
  };
}

function checkFfmpeg(): Promise<CheckResult> {
  const base = { id: "ffmpeg", name: "FFmpeg (rendering)", need: "launch" as const, envs: ["FFMPEG_PATH"] };
  return new Promise((resolve) => {
    execFile(/*turbopackIgnore: true*/ env("FFMPEG_PATH") || "ffmpeg", ["-hide_banner", "-buildconf"], { timeout: T }, (err, stdout, stderr) => {
      if (err) return resolve({ ...base, status: "error", detail: "FFmpeg isn't installed or not on PATH.", fix: "Install FFmpeg (winget install Gyan.FFmpeg on Windows) or set FFMPEG_PATH." });
      const conf = `${stdout}${stderr}`;
      resolve(conf.includes("libass") ? { ...base, status: "ok", detail: "Installed with libass (captions)." } : { ...base, status: "error", detail: "FFmpeg is missing libass, so captions can't be drawn.", fix: "Install a full FFmpeg build." });
    });
  });
}

async function checkDatabase(): Promise<CheckResult> {
  const base = { id: "db", name: "Database (Postgres)", need: "launch" as const, envs: ["DATABASE_URL"] };
  try {
    const { db } = await import("@/db");
    await db.execute(sql`select 1`);
    return { ...base, status: "ok", detail: "Connected." };
  } catch (e) {
    return { ...base, status: "error", detail: `Can't connect: ${(e instanceof Error ? e.message : String(e)).slice(0, 100)}`, fix: "Start it with `npm run services:up` (Docker) and check DATABASE_URL." };
  }
}

/** Stock B-roll: Pexels (free key). */
export async function checkPexels(): Promise<CheckResult> {
  const base = { id: "pexels", name: "Pexels — B-roll footage", need: "optional" as const, envs: ["PEXELS_API_KEY"], href: "https://www.pexels.com/api/" };
  const key = env("PEXELS_API_KEY");
  if (!key) return { ...base, status: env("PIXABAY_API_KEY") ? "warn" : "missing", detail: env("PIXABAY_API_KEY") ? "Not set; Pixabay is used for B-roll." : "No key — talking videos get no B-roll cutaways.", fix: "Free key at pexels.com/api (instant). Paste it as PEXELS_API_KEY." };
  const r = await get("https://api.pexels.com/v1/videos/search?query=coffee&orientation=portrait&per_page=1", { Authorization: key });
  if (r.status === 200) return { ...base, status: "ok", detail: "Key works. B-roll searches Pexels first (200 requests an hour, cached)." };
  if (r.status === 401 || r.status === 403) return { ...base, status: "error", detail: "Pexels rejected this key.", fix: "Copy the key again from pexels.com/api (your account → API)." };
  return { ...base, status: "error", detail: r.status ? `Pexels answered ${r.status}.` : `Couldn't reach Pexels (${r.body.slice(0, 80)}).` };
}

/** Stock B-roll: Pixabay (free key), the second source. */
export async function checkPixabay(): Promise<CheckResult> {
  const base = { id: "pixabay", name: "Pixabay — more B-roll footage", need: "optional" as const, envs: ["PIXABAY_API_KEY"], href: "https://pixabay.com/api/docs/" };
  const key = env("PIXABAY_API_KEY");
  if (!key) return { ...base, status: "missing", detail: "Not set (optional second B-roll source).", fix: "Log in at pixabay.com, open pixabay.com/api/docs and copy your key as PIXABAY_API_KEY." };
  const r = await get(`https://pixabay.com/api/videos/?key=${encodeURIComponent(key)}&q=coffee&per_page=3`, {});
  if (r.status === 200) return { ...base, status: "ok", detail: "Key works (searches cached 24 h, as Pixabay asks)." };
  if (r.status === 400 || r.status === 401 || r.status === 403) return { ...base, status: "error", detail: "Pixabay rejected this key.", fix: "Copy the key again from pixabay.com/api/docs while logged in." };
  return { ...base, status: "error", detail: r.status ? `Pixabay answered ${r.status}.` : `Couldn't reach Pixabay (${r.body.slice(0, 80)}).` };
}

/** The sound library on disk: SFX Kit (CC0) downloaded, and the emoji images. */
export function checkSounds(): CheckResult {
  const base = { id: "sounds", name: "Sound effects & emoji library", need: "launch" as const, envs: [] as string[] };
  const kit = path.resolve(process.env.SFX_KIT_DIR || "assets/sfx/wyzowl", "sounds.json");
  const emoji = path.resolve(process.env.EMOJI_DIR || "assets/emoji", "fire.png");
  const pro = path.resolve(process.env.SFX_PRO_DIR || "assets/sfx/pro", "manifest.json");
  const parts = [existsSync(pro) ? "Our sound pack" : null, existsSync(kit) ? "SFX Kit (CC0)" : null].filter(Boolean);
  if (!existsSync(kit)) return { ...base, status: "warn", detail: "SFX Kit not downloaded: edits use the simpler built-in sounds.", fix: "Run `npm run sfx:kit` (downloads ~40 MB of CC0 sounds, checksummed)." };
  if (!existsSync(emoji)) return { ...base, status: "warn", detail: `${parts.join(" + ")} ready, but the emoji images are missing.`, fix: "Run `npm run emoji:fetch`." };
  return { ...base, status: "ok", detail: `${parts.join(" + ")} and 3D emojis ready.` };
}

export async function runSetupChecks(): Promise<CheckResult[]> {
  const results = await Promise.all([checkDatabase(), checkFfmpeg(), checkClaude(), checkGroq(), checkWhop(), checkResend(), checkStorage(), checkGoogle(), checkPexels(), checkPixabay()]);
  return [...results, checkMusic(), checkSounds()];
}
