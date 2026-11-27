import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";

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
  /** Setting changes that would fix it (never secrets), e.g. { GEMINI_MODEL: "…" }. */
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

export async function checkGroq(): Promise<CheckResult> {
  const base = { id: "groq", name: "Groq — captions (speech to text)", need: "launch" as const, envs: ["GROQ_API_KEY"], href: "https://console.groq.com/keys" };
  const key = env("GROQ_API_KEY");
  if (!key) return { ...base, status: "missing", detail: "No key — videos get no captions.", fix: "Create a key at console.groq.com/keys and paste it as GROQ_API_KEY." };
  const r = await get("https://api.groq.com/openai/v1/models", { Authorization: `Bearer ${key}` });
  if (r.status === 200) {
    const ok = r.body.includes("whisper-large-v3-turbo");
    return { ...base, status: ok ? "ok" : "warn", detail: ok ? "Key works. Whisper Large v3 Turbo is available." : "Key works, but whisper-large-v3-turbo isn't listed for this account." };
  }
  if (r.status === 401 || r.status === 403) return { ...base, status: "error", detail: "Groq rejected this key.", fix: "Create a new key at console.groq.com/keys and paste it again (no quotes or spaces)." };
  return { ...base, status: "error", detail: r.status ? `Groq answered ${r.status}.` : `Couldn't reach Groq (${r.body.slice(0, 80)}).` };
}

/** Newest stable Flash model this key can use: the fix when GEMINI_MODEL names a retired or unknown model. */
async function bestFlashModel(key: string): Promise<string | null> {
  const r = await get("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", { "x-goog-api-key": key });
  if (r.status !== 200) return null;
  let ids: string[];
  try {
    const models = (JSON.parse(r.body).models ?? []) as Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    ids = models.filter((m) => m.supportedGenerationMethods?.includes("generateContent")).map((m) => (m.name ?? "").replace(/^models\//, ""));
  } catch {
    return null;
  }
  const version = (id: string) => Number(/^gemini-(\d+(?:\.\d+)?)-flash$/.exec(id)?.[1] ?? 0);
  const stable = ids.filter((id) => version(id) > 0).sort((a, b) => version(b) - version(a));
  return stable[0] ?? (ids.includes("gemini-flash-latest") ? "gemini-flash-latest" : null);
}

const PROBE_MS = 30_000;

/** Times one tiny generation. Catches models that exist but are queued for minutes (the newest ones, on the free tier). */
async function probeGemini(key: string, model: string): Promise<{ status: number; seconds: number; message: string }> {
  const t0 = Date.now();
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: "Reply with: ok" }] }], generationConfig: /^gemini-(3|4)/.test(model) ? { thinkingConfig: { thinkingLevel: "low" } } : {} }),
      signal: AbortSignal.timeout(PROBE_MS),
    });
    const body = await r.text();
    let message = "";
    try {
      message = String(JSON.parse(body).error?.message ?? "");
    } catch {
      /* not JSON */
    }
    return { status: r.status, seconds: (Date.now() - t0) / 1000, message };
  } catch {
    return { status: 0, seconds: (Date.now() - t0) / 1000, message: "timeout" };
  }
}

export async function checkGemini({ probe = false }: { probe?: boolean } = {}): Promise<CheckResult> {
  const model = env("GEMINI_MODEL") || "gemini-3.8-flash";
  const base = { id: "gemini", name: "Google Gemini — AI editing", need: "launch" as const, envs: ["GEMINI_API_KEY", "GEMINI_MODEL"], href: "https://aistudio.google.com/apikey" };
  const key = env("GEMINI_API_KEY");
  if (!key)
    return {
      ...base,
      status: "missing",
      detail: env("GROQ_API_KEY")
        ? "No key — Groq still plans the edits and views clips from still frames, but the AI can't watch the video itself."
        : "No key — edits use KivoEdit's basic rules (no AI shot picks, hooks or graphics).",
      fix: "Create a key at aistudio.google.com/apikey and paste it as GEMINI_API_KEY.",
    };
  const r = await get(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}`, { "x-goog-api-key": key });
  if (r.status === 200 && probe) {
    const p = await probeGemini(key, model);
    // Suggest an older model only when it's a different one (the engine falls back to these on its own anyway).
    const alt = (env("GEMINI_FALLBACK_MODEL") || "gemini-3.5-flash,gemini-3.5-flash-lite")
      .split(",")
      .map((m) => m.trim())
      .find((m) => m && m !== model);
    const slowFix = `Google queues its newest models on the free tier. Turn on billing for this key${alt ? `, or set GEMINI_MODEL=${alt} (older, usually quicker on the free tier)` : ""}.`;
    if (p.status === 0) return { ...base, status: "warn", keyOk: true, detail: `Key works, but ${model} didn't answer a tiny request within ${PROBE_MS / 1000}s.`, fix: slowFix };
    if (p.status === 429) return { ...base, status: "warn", keyOk: true, detail: `Key works, but ${model} is over its quota for this key.`, fix: "Turn on billing for this key in AI Studio, or wait for the quota to reset." };
    if (p.status !== 200) return { ...base, status: "error", keyOk: true, detail: `Key works, but ${model} answered ${p.status}${p.message ? `: ${p.message.slice(0, 100)}` : ""}.` };
    if (p.seconds > 15) return { ...base, status: "warn", keyOk: true, detail: `Key works, but ${model} took ${p.seconds.toFixed(0)}s to answer a tiny request.`, fix: slowFix };
    return { ...base, status: "ok", detail: `Key works. ${model} answered in ${p.seconds.toFixed(1)}s.` };
  }
  if (r.status === 200) return { ...base, status: "ok", detail: `Key works. Model ${model} is available.` };
  if (r.status === 404) {
    // Google answers 400 for a bad key before it looks up the model, so a 404 means the key is fine.
    const better = await bestFlashModel(key);
    return {
      ...base,
      status: "error",
      keyOk: true,
      ...(better && better !== model ? { suggest: { GEMINI_MODEL: better } } : {}),
      detail: `Key works, but model "${model}" isn't available to it.`,
      fix: better ? `Set GEMINI_MODEL=${better} (the newest Flash model this key can use).` : "Run `npm run models` and set GEMINI_MODEL to a Flash model from the list (default gemini-3.8-flash).",
    };
  }
  if (r.status === 400 || r.status === 401 || r.status === 403) return { ...base, status: "error", detail: "Google rejected this key.", fix: "Create a new key at aistudio.google.com/apikey (Gemini API) and paste it again." };
  return { ...base, status: "error", detail: r.status ? `Google answered ${r.status}.` : `Couldn't reach Google (${r.body.slice(0, 80)}).` };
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

export async function checkStorage(): Promise<CheckResult> {
  const base = { id: "storage", name: "Cloudflare R2 — video storage", need: "launch" as const, envs: ["STORAGE_DRIVER", "S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"], href: "https://dash.cloudflare.com/?to=/:account/r2" };
  if (env("STORAGE_DRIVER") !== "s3") return { ...base, status: process.env.NODE_ENV === "production" ? "error" : "warn", detail: "Using local disk (.volt/storage) — fine for development, not for a server.", fix: "Create an R2 bucket and API token, then set STORAGE_DRIVER=s3 and the S3_* values." };
  const missing = ["S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"].filter((k) => !env(k));
  if (missing.length) return { ...base, status: "error", detail: `Missing ${missing.join(", ")}.` };
  try {
    const { S3Client, HeadBucketCommand } = await import("@aws-sdk/client-s3");
    const s3 = new S3Client({ region: env("S3_REGION") || "auto", endpoint: env("S3_ENDPOINT"), credentials: { accessKeyId: env("S3_ACCESS_KEY_ID"), secretAccessKey: env("S3_SECRET_ACCESS_KEY") } });
    await s3.send(new HeadBucketCommand({ Bucket: env("S3_BUCKET") }), { abortSignal: AbortSignal.timeout(T) });
    return { ...base, status: "ok", detail: `Bucket ${env("S3_BUCKET")} is reachable.` };
  } catch (e) {
    return { ...base, status: "error", detail: `Can't open bucket ${env("S3_BUCKET")}: ${(e instanceof Error ? e.name : "error").slice(0, 60)}.`, fix: "Check the endpoint (https://<account>.r2.cloudflarestorage.com), bucket name and token permissions (Object Read & Write)." };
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

/** ElevenLabs: AI sound effects, the pro sound library and studio sound. The free plan can't be used commercially. */
export async function checkElevenLabs(): Promise<CheckResult> {
  const base = { id: "elevenlabs", name: "ElevenLabs — AI sound effects & studio sound", need: "optional" as const, envs: ["ELEVENLABS_API_KEY"], href: "https://elevenlabs.io/app/settings/api-keys" };
  const key = env("ELEVENLABS_API_KEY");
  if (!key) return { ...base, status: "missing", detail: "Not set — edits use the built-in sound library (SFX Kit), with no AI-made sounds.", fix: "Subscribe to Starter ($6/mo) or higher (the free plan is non-commercial), then create a key with Sound Effects (and Voice Isolator) access." };
  const r = await get("https://api.elevenlabs.io/v1/user/subscription", { "xi-api-key": key });
  if (r.status === 200) {
    let tier = "";
    try {
      tier = String((JSON.parse(r.body) as { tier?: string }).tier ?? "");
    } catch {
      /* not JSON */
    }
    if (tier === "free") return { ...base, status: "warn", keyOk: true, detail: "Key works, but this is the free plan: its sounds can't be used in customers' videos.", fix: "Upgrade to Starter ($6/mo) or higher for a commercial licence." };
    return { ...base, status: "ok", detail: `Key works${tier ? ` (${tier} plan)` : ""}. AI sound effects are on (SFX_AI_MAX per edit, cached).` };
  }
  if (r.status === 401) return { ...base, status: "warn", detail: "ElevenLabs refused the account check: the key is wrong, or it lacks the User read permission.", fix: "Create a key at elevenlabs.io/app/settings/api-keys with Sound Effects, Voice Isolator and User (read) access." };
  return { ...base, status: "error", detail: r.status ? `ElevenLabs answered ${r.status}.` : `Couldn't reach ElevenLabs (${r.body.slice(0, 80)}).` };
}

/** The sound library on disk: SFX Kit (CC0) downloaded, and the emoji images. */
export function checkSounds(): CheckResult {
  const base = { id: "sounds", name: "Sound effects & emoji library", need: "launch" as const, envs: [] as string[] };
  const kit = path.resolve(process.env.SFX_KIT_DIR || "assets/sfx/wyzowl", "sounds.json");
  const emoji = path.resolve(process.env.EMOJI_DIR || "assets/emoji", "fire.png");
  const pro = path.resolve(process.env.SFX_PRO_DIR || "assets/sfx/pro", "manifest.json");
  const parts = [existsSync(pro) ? "ElevenLabs pro library" : null, existsSync(kit) ? "SFX Kit (CC0)" : null].filter(Boolean);
  if (!existsSync(kit)) return { ...base, status: "warn", detail: "SFX Kit not downloaded: edits use the simpler built-in sounds.", fix: "Run `npm run sfx:kit` (downloads ~40 MB of CC0 sounds, checksummed)." };
  if (!existsSync(emoji)) return { ...base, status: "warn", detail: `${parts.join(" + ")} ready, but the emoji images are missing.`, fix: "Run `npm run emoji:fetch`." };
  return { ...base, status: "ok", detail: `${parts.join(" + ")} and 3D emojis ready.` };
}

/** `probe` also times a tiny Gemini request (a few seconds; the CLI uses it, the dev Setup page skips it). */
export async function runSetupChecks({ probe = false }: { probe?: boolean } = {}): Promise<CheckResult[]> {
  const results = await Promise.all([checkDatabase(), checkFfmpeg(), checkGroq(), checkGemini({ probe }), checkWhop(), checkResend(), checkStorage(), checkGoogle(), checkPexels(), checkPixabay(), checkElevenLabs()]);
  return [...results, checkMusic(), checkSounds()];
}
