/**
 * Operational alerts: something a person should look at soon (a job that failed for an internal reason, a payment
 * webhook that matched no plan or user, sign-in email near its quota, a worker disk filling up).
 *
 * Every alert is logged as one line starting with `[alert]` (so `docker compose logs | grep '\[alert\]'` finds them),
 * emailed through Resend (lib/email.ts, sendAlertEmail: each key once per 6-hour slot, 10 a day at most), and posted to
 * ALERT_WEBHOOK_URL when it is set: a Slack or Discord incoming-webhook URL (both read the same JSON). The same key is
 * logged and posted at most once per ALERT_THROTTLE_MIN minutes (default 15) per process, so a problem that repeats
 * can't flood anything. Alerting never throws and never blocks the caller.
 *
 * Errors and alerts also go to Sentry when SENTRY_DSN is set (lib/sentry.ts registers itself here as the error sink).
 */

const lastSent: Map<string, number> = ((globalThis as { __voltAlerts?: Map<string, number> }).__voltAlerts ??= new Map());

/** Where errors and alerts also go: Sentry, when it's on (lib/sentry.ts). This file never imports it. */
export type ErrorSink = {
  error(key: string, error: unknown, context: string): void;
  message(key: string, text: string): void;
  flush(ms: number): Promise<unknown>;
};
// On globalThis: Next.js can load this module more than once, and instrumentation.ts sets the sink in one copy.
const sinkHolder = globalThis as { __voltErrorSink?: ErrorSink };

export function setErrorSink(sink: ErrorSink | undefined): void {
  sinkHolder.__voltErrorSink = sink;
}

/** Waits up to `ms` for reported errors to reach Sentry. Call it before the process exits. */
export async function flushErrors(ms = 2000): Promise<void> {
  await sinkHolder.__voltErrorSink?.flush(ms).catch(() => undefined);
}

function toSink(send: (sink: ErrorSink) => void): void {
  const sink = sinkHolder.__voltErrorSink;
  if (!sink) return;
  try {
    send(sink);
  } catch (e) {
    console.error(`[alert] error tracker failed: ${e instanceof Error ? e.message : e}`);
  }
}

/**
 * Strip what must never leave the server in an alert: email addresses, URL query strings (signed links, tokens), and
 * the values of a failed database query (Drizzle's "params: …" line, e.g. a session token being looked up).
 */
export function scrub(text: string): string {
  return text
    .replace(/\bparams: [^\n]*/g, "params: <redacted>")
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "<email>")
    .replace(/(https?:\/\/[^\s?#"']+)[?#][^\s"']*/g, "$1?<redacted>")
    .replace(/\b(Bearer|key|token|secret|password)([=: ]+)[^\s&"']+/gi, "$1$2<redacted>");
}

const throttleMs = () => Math.max(0, Number(process.env.ALERT_THROTTLE_MIN ?? 15)) * 60_000;
const service = () => process.env.VOLT_SERVICE || (process.argv.some((a) => a.includes("worker")) ? "worker" : "web");

export function alert(key: string, message: string): void {
  if (notify(key, message)) toSink((sink) => sink.message(key, message));
}

/** An unexpected error: logged with its stack and alerted (throttled per `key`). Sentry gets each occurrence. */
export function reportError(key: string, error: unknown, context = ""): void {
  const msg = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  if (error instanceof Error && error.stack) console.error(scrub(error.stack));
  notify(key, `${context ? `${context}: ` : ""}${msg}`);
  toSink((sink) => sink.error(key, error, context));
}

/** Logs the alert and posts it to the webhook, unless the same key went out within ALERT_THROTTLE_MIN. */
function notify(key: string, message: string): boolean {
  const now = Date.now();
  const last = lastSent.get(key);
  if (last !== undefined && now - last < throttleMs()) return false;
  lastSent.set(key, now);
  if (lastSent.size > 500) for (const [k, t] of lastSent) if (now - t > throttleMs()) lastSent.delete(k);

  const text = scrub(`[${service()}] ${message}`).slice(0, 1800);
  console.error(`[alert] ${key}: ${text}`);
  emailAlert(key, text);
  const url = process.env.ALERT_WEBHOOK_URL;
  if (!url) return true;
  // `text` is what Slack reads, `content` what Discord reads; each ignores the other.
  void fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: `KivoEdit alert (${key}): ${text}`, content: `KivoEdit alert (${key}): ${text}` }),
    signal: AbortSignal.timeout(5000),
  })
    .then((r) => {
      if (!r.ok) console.error(`[alert] webhook answered ${r.status}`);
    })
    .catch((e) => console.error(`[alert] webhook failed: ${e instanceof Error ? e.message : e}`));
  return true;
}

/** By email too. lib/email.ts raises alerts itself, so it's loaded only when an alert goes out. */
function emailAlert(key: string, text: string): void {
  if (!process.env.RESEND_API_KEY) return;
  void import("./email")
    .then((m) => m.sendAlertEmail(key, text))
    .catch((e) => console.error(`[alert] email failed: ${e instanceof Error ? e.message : e}`));
}
