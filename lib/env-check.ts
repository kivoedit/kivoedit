import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { config } from "@/engine/config";
import { signupOpen } from "./access";
import { billingEnabled } from "./billing-config";

/**
 * Tracks real edits can use: entries in the music library's manifest.json (MUSIC_DIR, default assets/music) whose file
 * exists, leaving out development test signals the way engine/music.ts does.
 */
function musicTrackCount(): number {
  const dir = config.musicDir;
  try {
    const m = JSON.parse(readFileSync(/*turbopackIgnore: true*/ path.join(dir, "manifest.json"), "utf8")) as { tracks?: Array<{ file?: unknown; license?: unknown; devOnly?: unknown }> };
    return (m.tracks ?? []).filter(
      (t) => typeof t.file === "string" && t.devOnly !== true && !/development only|test signal/i.test(String(t.license ?? "")) && existsSync(/*turbopackIgnore: true*/ path.resolve(dir, t.file)),
    ).length;
  } catch {
    return 0; // no manifest, or not JSON
  }
}

/** What's not connected yet, for the development banner in the app (never shown in production). */
export function devSetupGaps(): Array<{ key: string; what: string; fix: string; href?: string }> {
  if (process.env.NODE_ENV === "production") return [];
  const e = process.env;
  const gaps: Array<{ key: string; what: string; fix: string; href?: string }> = [];
  if (!e.ANTHROPIC_API_KEY?.trim())
    gaps.push({
      key: "claude",
      what: e.GROQ_API_KEY ? "Claude isn't connected, so Groq views the clips and plans the edits (the backup AI)" : "AI editing is off (basic rules only)",
      fix: "add ANTHROPIC_API_KEY (npm run setup -- --ai)",
      href: "https://console.anthropic.com/settings/keys",
    });
  if (!e.GROQ_API_KEY)
    gaps.push({ key: "groq", what: "Captions are off, and nothing takes over when Claude is busy", fix: "add GROQ_API_KEY (free key)", href: "https://console.groq.com/keys" });
  if (!musicTrackCount()) gaps.push({ key: "music", what: "No music library", fix: "add tracks to assets/music with a manifest.json entry (see docs/COSTS.md)" });
  return gaps;
}

/**
 * Fail fast in production when required settings are missing, and warn about optional ones.
 * Called at server start (instrumentation.ts) and worker start.
 */
export function checkEnv(service: "web" | "worker"): void {
  if (process.env.NODE_ENV !== "production") {
    // Development: say it loudly at start-up instead of producing edits that look broken.
    for (const g of devSetupGaps()) console.warn(`[${service}] setup: ${g.what} — ${g.fix}${g.href ? ` (${g.href})` : ""}`);
    return;
  }
  const e = process.env;
  const errors: string[] = [];
  const warnings: string[] = [];
  const need = (key: string, why: string) => !e[key] && errors.push(`${key} — ${why}`);

  need("DATABASE_URL", "Postgres connection string");
  need("APP_URL", "public https URL, e.g. https://kivoedit.com");
  need("BETTER_AUTH_SECRET", "random 32+ character secret");
  need("BETTER_AUTH_URL", "same as APP_URL");
  if (e.BETTER_AUTH_SECRET && e.BETTER_AUTH_SECRET.length < 32) errors.push("BETTER_AUTH_SECRET — must be at least 32 characters");
  if (e.APP_URL && !e.APP_URL.startsWith("https://")) errors.push("APP_URL — must start with https:// in production");
  if (e.STORAGE_DRIVER !== "s3") errors.push("STORAGE_DRIVER — must be s3 (Cloudflare R2) in production");
  for (const k of ["S3_ENDPOINT", "S3_REGION", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"]) need(k, "Cloudflare R2 (R2 → Manage API tokens)");
  if (e.S3_ENDPOINT?.includes(".r2.cloudflarestorage.com") && e.S3_REGION !== "auto")
    warnings.push("S3_REGION — Cloudflare R2 expects auto");
  if (service === "web") need("RESEND_API_KEY", "sending sign-in emails");

  if (e.ANTHROPIC_API_KEY?.trim().startsWith("sk-ant-usr") && !e.ANTHROPIC_WORKSPACE_ID?.trim())
    warnings.push("ANTHROPIC_WORKSPACE_ID missing — this Claude key isn't scoped to a workspace, so every Claude call fails until it names one (Groq takes over)");
  if (!e.ANTHROPIC_API_KEY?.trim())
    warnings.push(e.GROQ_API_KEY ? "ANTHROPIC_API_KEY missing — Groq views the clips and plans the edits (the backup AI)" : "ANTHROPIC_API_KEY missing — and no GROQ_API_KEY either, so edits use the basic rule-based editor");
  if (!e.GROQ_API_KEY)
    warnings.push("GROQ_API_KEY missing — no captions (talking clips are still cut at pauses found in the audio), and nothing takes over when Claude is busy");
  if (service === "web" && !(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET)) warnings.push("Google sign-in not configured — email links only");
  // The founder test is invite-only: an empty list would close sign-up to everyone, so say so at start-up instead.
  if (service === "web" && !e.SIGNUP_ALLOWLIST?.trim() && !signupOpen())
    errors.push("SIGNUP_ALLOWLIST — who may create an account (comma-separated emails or @domain); SIGNUP_OPEN=true opens sign-up to anyone instead");
  if (service === "web" && e.SIGNUP_OPEN === "true") warnings.push("SIGNUP_OPEN=true — anyone can create an account");
  if (service === "web" && e.FOUNDER_EMAILS?.trim() && billingEnabled()) warnings.push("FOUNDER_EMAILS is ignored while checkout is on — founders get the plan they pay for");
  if (service === "web" && !(e.WHOP_API_KEY && e.WHOP_PLAN_CREATOR_MONTHLY)) warnings.push("Whop not configured (WHOP_API_KEY / WHOP_PLAN_*) — upgrades disabled");
  if (service === "web" && e.WHOP_API_KEY && !e.WHOP_WEBHOOK_SECRET) errors.push("WHOP_WEBHOOK_SECRET — required when Whop is configured, or paid plans never activate");
  if (e.WHOP_API_KEY && e.WHOP_ENVIRONMENT === "sandbox") warnings.push("WHOP_ENVIRONMENT=sandbox — checkout uses test payments");
  if (e.ALLOW_DEV_PLAN_SWITCH === "true") warnings.push("ALLOW_DEV_PLAN_SWITCH=true is ignored in production");
  if (e.ALLOW_PRIVATE_URLS === "true") errors.push("ALLOW_PRIVATE_URLS — must be false in production (SSRF protection)");
  if (service === "web" && !e.SUPPORT_EMAIL) warnings.push("SUPPORT_EMAIL missing — the footer Contact link shows a placeholder");
  if (service === "web" && (!e.LEGAL_ENTITY || !e.LEGAL_ADDRESS || !e.LEGAL_JURISDICTION))
    warnings.push("LEGAL_ENTITY / LEGAL_ADDRESS / LEGAL_JURISDICTION missing — Terms and Privacy show placeholders instead of who runs KivoEdit");
  if (!musicTrackCount()) warnings.push("No music tracks in MUSIC_DIR (default assets/music) — edits keep the clips' own sound");
  if (!(e.RESEND_API_KEY && (e.ALERT_EMAIL || e.ADMIN_EMAILS || e.FOUNDER_EMAILS)) && !e.ALERT_WEBHOOK_URL)
    warnings.push("No one gets alerts (failed edits, billing problems, a stuck worker, low disk): set RESEND_API_KEY and ALERT_EMAIL, or ALERT_WEBHOOK_URL");
  if (!e.SENTRY_DSN) warnings.push("SENTRY_DSN missing — no error tracking: errors reach only the logs and the alerts");
  else if (!/^https?:\/\/[^@\s/]+@[^\s/]+(\/[^\s]*)?\/\d+$/.test(e.SENTRY_DSN)) warnings.push("SENTRY_DSN doesn't look like a Sentry DSN (https://<key>@<host>/<project id>) — Sentry will ignore it");
  if (service === "web" && !(e.TURNSTILE_SITE_KEY && e.TURNSTILE_SECRET_KEY))
    warnings.push("TURNSTILE_SITE_KEY / TURNSTILE_SECRET_KEY missing — the sign-in form has no bot check (the per-email limits still apply)");

  for (const w of warnings) console.warn(`[env] warning: ${w}`);
  if (errors.length) {
    console.error(`[env] KivoEdit ${service} cannot start — missing or invalid settings:\n  - ${errors.join("\n  - ")}`);
    throw new Error("Invalid production environment (see messages above)");
  }
}
