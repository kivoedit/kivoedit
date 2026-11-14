/**
 * Fail fast in production when required settings are missing, and warn about optional ones.
 * Called at server start (instrumentation.ts) and worker start.
 */
export function checkEnv(service: "web" | "worker"): void {
  if (process.env.NODE_ENV !== "production") return;
  const e = process.env;
  const errors: string[] = [];
  const warnings: string[] = [];
  const need = (key: string, why: string) => !e[key] && errors.push(`${key} — ${why}`);

  need("DATABASE_URL", "Postgres connection string");
  need("APP_URL", "public https URL, e.g. https://volt.example.com");
  need("BETTER_AUTH_SECRET", "random 32+ character secret");
  need("BETTER_AUTH_URL", "same as APP_URL");
  if (e.BETTER_AUTH_SECRET && e.BETTER_AUTH_SECRET.length < 32) errors.push("BETTER_AUTH_SECRET — must be at least 32 characters");
  if (e.APP_URL && !e.APP_URL.startsWith("https://")) errors.push("APP_URL — must start with https:// in production");
  if (e.STORAGE_DRIVER !== "s3") errors.push("STORAGE_DRIVER — must be s3 (Cloudflare R2) in production");
  for (const k of ["S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"]) need(k, "Cloudflare R2 storage");
  if (service === "web") need("RESEND_API_KEY", "sending sign-in emails");

  if (!e.GEMINI_API_KEY) warnings.push("GEMINI_API_KEY missing — edits use the basic rule-based editor");
  if (!e.GROQ_API_KEY) warnings.push("GROQ_API_KEY missing — no captions or talking-head jump cuts");
  if (service === "web" && !(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET)) warnings.push("Google sign-in not configured — email links only");
  if (service === "web" && !(e.WHOP_API_KEY && e.WHOP_PLAN_CREATOR_MONTHLY)) warnings.push("Whop not configured (WHOP_API_KEY / WHOP_PLAN_*) — upgrades disabled");
  if (service === "web" && e.WHOP_API_KEY && !e.WHOP_WEBHOOK_SECRET) errors.push("WHOP_WEBHOOK_SECRET — required when Whop is configured, or paid plans never activate");
  if (e.WHOP_API_KEY && e.WHOP_ENVIRONMENT === "sandbox") warnings.push("WHOP_ENVIRONMENT=sandbox — checkout uses test payments");
  if (e.ALLOW_DEV_PLAN_SWITCH === "true") warnings.push("ALLOW_DEV_PLAN_SWITCH=true is ignored in production");
  if (e.ALLOW_PRIVATE_URLS === "true") errors.push("ALLOW_PRIVATE_URLS — must be false in production (SSRF protection)");
  if (e.MUSIC_DIR?.includes("samples")) warnings.push("MUSIC_DIR points at the dev test beat — add licensed tracks to assets/music");

  for (const w of warnings) console.warn(`[env] warning: ${w}`);
  if (errors.length) {
    console.error(`[env] Volt ${service} cannot start — missing or invalid settings:\n  - ${errors.join("\n  - ")}`);
    throw new Error("Invalid production environment (see messages above)");
  }
}
