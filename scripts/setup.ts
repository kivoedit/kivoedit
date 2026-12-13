/**
 * Step-by-step key setup: asks for each missing key, tests it live, and saves it to .env only when it works.
 *   npm run setup                 (everything, step by step; keys go to .env)
 *   npm run setup -- --ai         (just one section: --ai, --google, --resend, --storage, --whop — combine as you like)
 *   npm run setup -- --storage --file .env.production   (save to the server's settings instead)
 * Press Enter to skip a step. Nothing is sent anywhere except a read-only test call to that key's own provider.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { parseArgs } from "node:util";
import { checkClaude, checkGoogle, checkGroq, checkResend, checkStorage, checkWhop, runSetupChecks, type CheckResult } from "../lib/setup-checks";

const { values } = parseArgs({
  options: {
    file: { type: "string", default: ".env" },
    // Run one section only (several can be combined): the AI keys, Google sign-in, Resend email, storage, Whop.
    ai: { type: "boolean", default: false },
    google: { type: "boolean", default: false },
    resend: { type: "boolean", default: false },
    storage: { type: "boolean", default: false },
    whop: { type: "boolean", default: false },
  },
});
const file = path.resolve(values.file!);
if (existsSync(file)) process.loadEnvFile(file);

/** Replace KEY=… in the env file, or append it. Values with spaces or # are quoted. */
export function upsertEnv(envFile: string, key: string, value: string) {
  const text = existsSync(envFile) ? readFileSync(envFile, "utf8") : "";
  const safe = /[\s#"']/.test(value) ? `"${value.replace(/"/g, '\\"')}"` : value;
  const line = `${key}=${safe}`;
  const re = new RegExp(`^${key}=.*$`, "m");
  const next = re.test(text) ? text.replace(re, line) : `${text.replace(/\s*$/, "")}\n${line}\n`;
  writeFileSync(envFile, next);
  process.env[key] = value;
}

const tty = Boolean(process.stdin.isTTY);
// One reader for the whole session (works typed or piped); keys show as • while typing or pasting.
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: tty });
let prompt = "";
let secretMode = false;
if (tty) {
  // Mask secrets both when characters are echoed and when readline redraws the whole line (e.g. after Backspace).
  const r = rl as unknown as { _writeToOutput: (s: string) => void; line: string };
  const write = r._writeToOutput.bind(rl);
  r._writeToOutput = (s: string) => {
    if (!secretMode) return write(s);
    const line = r.line ?? "";
    if (s.includes(prompt)) return write(line ? s.replace(prompt + line, prompt + "•".repeat(line.length)) : s);
    return write(s.replace(/[^\r\n]/g, "•"));
  };
}
// Buffered line reader: answers typed (or piped) ahead of a prompt are kept, and a closed input reads as "skip".
const lines = rl[Symbol.asyncIterator]();
let closed = false;
rl.on("close", () => {
  closed = true;
});
async function ask(question: string, secret = false): Promise<string> {
  prompt = question;
  secretMode = secret;
  if (closed) process.stdout.write(question);
  else {
    rl.setPrompt(question);
    rl.prompt();
  }
  const { value, done } = await lines.next();
  secretMode = false;
  if (!tty) process.stdout.write("\n");
  return done ? "" : String(value).trim().replace(/^["']|["']$/g, "");
}

const show = (r: CheckResult) => console.log(`   ${r.status === "ok" ? "✔" : r.status === "warn" ? "!" : "✘"} ${r.detail}${r.status !== "ok" && r.fix ? `\n     → ${r.fix}` : ""}`);

/** One key: explain, ask, test, save. Returns true when it ends up working. */
async function step(title: string, why: string, key: string, where: string, check: () => Promise<CheckResult>) {
  console.log(`\n■ ${title}\n  ${why}`);
  let r = await check();
  if (r.status === "ok") {
    console.log(`   ✔ Already working (${key}).`);
    return true;
  }
  // A saved key that works with a caveat (a slow free-tier model, say) is kept; the note says what to improve.
  if (r.status === "warn" && process.env[key]) {
    console.log(`   ✔ Already set (${key}), with a note:`);
    show(r);
    return true;
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    const v = await ask(`  Paste ${key} (from ${where}), then press Enter. Enter alone skips: `, true);
    if (!v) return false;
    const before = process.env[key];
    process.env[key] = v;
    r = await check();
    // The key is fine but a related setting is out of date (e.g. a retired model): fix the setting and re-test.
    if (r.status === "error" && r.keyOk && r.suggest) {
      for (const [k, val] of Object.entries(r.suggest)) {
        console.log(`   ${k} named something this key can't use, so it's now ${val}.`);
        upsertEnv(file, k, val);
      }
      r = await check();
    }
    if (r.status === "ok" || r.status === "warn" || r.keyOk) {
      upsertEnv(file, key, v);
      show(r);
      console.log(`   Saved to ${path.basename(file)}.`);
      return r.status !== "error";
    }
    if (before === undefined) delete process.env[key];
    else process.env[key] = before;
    show(r);
  }
  return false;
}

const picked = values.ai || values.google || values.resend || values.storage || values.whop;
const yes = async (q: string) => (await ask(`\n${q} [y/N] `)).toLowerCase().startsWith("y");
const appUrl = (process.env.APP_URL || "http://localhost:3100").replace(/\/$/, "");

if (picked) {
  console.log(`KivoEdit setup — saving to ${path.basename(file)}\n`);
  console.log("  1. If this file is open in Notepad, close that tab and click \"Don't save\" first.");
  console.log("  2. Copy a value in your browser, click this window, press Ctrl+V (secrets show as dots), then Enter.");
  console.log("\n  Keys are tested live before they're saved. Press Enter to skip a step.");
} else {
  console.log(`KivoEdit setup — keys are saved to ${file}\n`);
  console.log("Each key is tested with a free, read-only call before it's saved. Press Enter to skip any step.");
}

if (values.ai || !picked) {
  await step(
    "AI editing — Claude (the main AI, pay as you go)",
    "Opus 5.5 plans and directs each edit with its style's skill and makes the changes asked for in chat; Haiku 5.5 views the clips. Billed per token (about $0.05 a first edit, $0.45–0.50 with the director): see docs/COSTS.md. Give the key a monthly spend limit.",
    "ANTHROPIC_API_KEY",
    "console.anthropic.com (the Claude Console) → API keys → Create key; Limits sets the monthly spend cap",
    checkClaude,
  );
  await step(
    "Captions and the backup AI — Groq (free to start)",
    "Writes word-by-word captions (Claude can't hear audio) and takes over when Claude is busy or not set up. Move the key to the Developer tier before real use (the free tier's per-minute limits are low).",
    "GROQ_API_KEY",
    "console.groq.com/keys",
    checkGroq,
  );
}

if (values.google || (!picked && (await yes("Set up “Continue with Google” sign-in now?")))) {
  console.log("\n■ Google sign-in");
  console.log("  Google Cloud → APIs & Services → Credentials → Create credentials → OAuth client ID → Web application.");
  console.log(`  Authorised redirect URI:  ${appUrl}/api/auth/callback/google`);
  const id = await ask("  Paste the Client ID (ends with .apps.googleusercontent.com), Enter to skip: ");
  if (id && !/\.apps\.googleusercontent\.com$/.test(id)) console.log("   ✘ That doesn't look like a Google OAuth client ID — copy the whole ID.");
  else if (id) {
    const secret = await ask("  Paste the Client secret (starts with GOCSPX-), Enter to skip: ", true);
    if (secret) {
      process.env.GOOGLE_CLIENT_ID = id;
      process.env.GOOGLE_CLIENT_SECRET = secret;
      const r = await checkGoogle();
      show(r);
      if (r.status !== "error") {
        upsertEnv(file, "GOOGLE_CLIENT_ID", id);
        upsertEnv(file, "GOOGLE_CLIENT_SECRET", secret);
        console.log(`   Saved to ${path.basename(file)}. Restart the web app, then try “Continue with Google”.`);
      }
    }
  }
}

if (values.resend || (!picked && (await yes("Set up sign-in emails (Resend) now?")))) {
  await step("Sign-in emails — Resend", "Sends magic sign-in links. Free up to 3,000 emails a month.", "RESEND_API_KEY", "resend.com/api-keys", checkResend);
  if (!process.env.EMAIL_FROM) {
    const from = await ask('  Sender, e.g. KivoEdit <login@yourdomain.com> (Enter to skip): ');
    if (from) upsertEnv(file, "EMAIL_FROM", from);
  }
}

if (values.storage || (!picked && (await yes("Set up video storage (Supabase Storage) now? Needed on your server, not on this PC.")))) {
  console.log("\n■ Video storage — Supabase Storage (docs/DEPLOY.md, step 4)");
  console.log("  Supabase → your project → Storage → New bucket (private, e.g. kivoedit-media); then Storage → Settings → S3 Connection: the endpoint, the region and a new access key.");
  const endpoint = (await ask("  Paste the endpoint (https://<project-ref>.storage.supabase.co/storage/v1/s3), Enter to skip: ")).trim().replace(/\/+$/, "");
  if (endpoint && !endpoint.startsWith("https://")) console.log("   ✘ The endpoint should start with https:// — nothing saved.");
  else if (endpoint) {
    const region = (await ask("  Region (shown with the endpoint, e.g. us-east-1): ")).trim();
    const bucket = await ask("  Bucket name: ");
    const keyId = await ask("  Access key ID: ");
    const secret = await ask("  Secret access key: ", true);
    if (region && bucket && keyId && secret) {
      Object.assign(process.env, { S3_ENDPOINT: endpoint, S3_REGION: region, S3_BUCKET: bucket, S3_ACCESS_KEY_ID: keyId, S3_SECRET_ACCESS_KEY: secret });
      const driver = process.env.STORAGE_DRIVER;
      process.env.STORAGE_DRIVER = "s3"; // test the bucket without switching this PC's storage
      const r = await checkStorage();
      process.env.STORAGE_DRIVER = driver;
      show(r);
      if (r.status === "ok") {
        for (const k of ["S3_ENDPOINT", "S3_REGION", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"]) upsertEnv(file, k, process.env[k]!);
        // On this PC, videos keep going to the local disk unless you're writing the server's file.
        if (path.basename(file) !== ".env") upsertEnv(file, "STORAGE_DRIVER", "s3");
        console.log(`   Saved to ${path.basename(file)}.${path.basename(file) === ".env" ? " This PC keeps using local storage; set STORAGE_DRIVER=s3 on the server." : ""}`);
      }
    }
  }
}

if (values.whop || (!picked && (await yes("Set up payments (Whop) now? It needs products and plans created in Whop first — see docs/LAUNCH.md step 3.")))) {
  for (const [k, label] of [
    ["WHOP_API_KEY", "Whop API key (Dashboard → Developer)"],
    ["WHOP_WEBHOOK_SECRET", "Webhook secret (Dashboard → Developer → Webhooks)"],
    ["WHOP_PLAN_AGENT_MONTHLY", "Agent monthly plan ID"],
    ["WHOP_PLAN_AGENT_YEARLY", "Agent yearly plan ID"],
    ["WHOP_PLAN_CREATOR_MONTHLY", "Creator monthly plan ID"],
    ["WHOP_PLAN_CREATOR_YEARLY", "Creator yearly plan ID"],
    ["WHOP_PLAN_PRO_MONTHLY", "Pro monthly plan ID"],
    ["WHOP_PLAN_PRO_YEARLY", "Pro yearly plan ID"],
    ["WHOP_PLAN_TRIAL", "$1 trial plan ID ($1 today, 3-day trial, then Creator monthly)"],
  ] as const) {
    if (process.env[k]) continue;
    const v = await ask(`  ${label} (Enter to skip): `, k === "WHOP_API_KEY" || k === "WHOP_WEBHOOK_SECRET");
    if (v) upsertEnv(file, k, v);
  }
  show(await checkWhop());
}

console.log("\nSummary:");
const results = await runSetupChecks();
const shown = picked ? results.filter((r) => (values.ai && (r.id === "claude" || r.id === "groq")) || (values.google && r.id === "google") || (values.resend && r.id === "resend") || (values.storage && r.id === "storage") || (values.whop && r.id === "whop")) : results;
for (const r of shown) console.log(`  ${r.status === "ok" ? "✔" : r.status === "warn" ? "!" : r.status === "missing" ? "·" : "✘"} ${r.name} — ${r.detail}`);
console.log(picked ? "\nDone. You can close this window." : "\nRestart the web app and the worker (npm run dev / npm run worker) so they pick up the new keys.");
if (!closed) rl.close();
process.exit(0);
