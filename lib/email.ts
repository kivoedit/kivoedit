import { createHmac } from "node:crypto";
import { and, eq, gt, sql as dsql } from "drizzle-orm";
import { db } from "@/db";
import { authEmailSends, emailCounters } from "@/db/schema";
import { alert } from "./alert";
import { newId } from "./id";

/* ---------------- sign-in email limits ---------------- */

/** Sign-in emails per address: 3 per 15 minutes and 10 per 24 hours. */
export const SIGN_IN_EMAIL_LIMITS = { per15Min: 3, perDay: 10 } as const;

/** One address however it is typed: lower case, no "+tag", and Gmail without dots (all reach the same inbox). */
export function normalizeEmail(email: string): string {
  const e = email.trim().toLowerCase();
  const at = e.lastIndexOf("@");
  if (at < 1) return e;
  let local = e.slice(0, at).split("+")[0] || e.slice(0, at);
  let domain = e.slice(at + 1);
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") local = local.replace(/\./g, "");
  return `${local}@${domain}`;
}

/** Rows are keyed by a keyed hash of the normalized address, so the table never holds an email address. */
const emailKey = (email: string) => createHmac("sha256", process.env.BETTER_AUTH_SECRET || "kivoedit-dev").update(normalizeEmail(email)).digest("hex").slice(0, 40);

export class SignInEmailLimited extends Error {
  constructor(public readonly retryAfterSec: number) {
    const wait = retryAfterSec >= 3600 ? `${Math.ceil(retryAfterSec / 3600)} hour${retryAfterSec >= 7200 ? "s" : ""}` : `${Math.max(1, Math.ceil(retryAfterSec / 60))} minute${retryAfterSec > 60 ? "s" : ""}`;
    super(`We've sent several sign-in links to this address already. Check your inbox and spam folder, or try again in ${wait}.`);
    this.name = "SignInEmailLimited";
  }
}

/**
 * Reserve one sign-in email for `email`, or throw SignInEmailLimited. Atomic per address (an advisory lock), so
 * parallel requests can't slip past the limit. Counts requests, not deliveries: a failed send still counts.
 */
export async function reserveSignInEmail(email: string): Promise<void> {
  const key = emailKey(email);
  await db.transaction(async (tx) => {
    await tx.execute(dsql`select pg_advisory_xact_lock(hashtext(${"volt:email:" + key}))`);
    const [row] = await tx
      .select({
        day: dsql<number>`count(*)::int`,
        recent: dsql<number>`(count(*) filter (where ${authEmailSends.createdAt} > now() - interval '15 minutes'))::int`,
        firstRecent: dsql<string | null>`min(${authEmailSends.createdAt}) filter (where ${authEmailSends.createdAt} > now() - interval '15 minutes')`,
        firstToday: dsql<string | null>`min(${authEmailSends.createdAt})`,
      })
      .from(authEmailSends)
      .where(and(eq(authEmailSends.emailKey, key), gt(authEmailSends.createdAt, dsql`now() - interval '24 hours'`)));
    const until = (first: string | null, windowMs: number) => Math.max(1, Math.round(((first ? new Date(first).getTime() : Date.now()) + windowMs - Date.now()) / 1000));
    if ((row?.day ?? 0) >= SIGN_IN_EMAIL_LIMITS.perDay) throw new SignInEmailLimited(until(row?.firstToday ?? null, 86_400_000));
    if ((row?.recent ?? 0) >= SIGN_IN_EMAIL_LIMITS.per15Min) throw new SignInEmailLimited(until(row?.firstRecent ?? null, 15 * 60_000));
    await tx.insert(authEmailSends).values({ id: newId("es"), emailKey: key });
  });
}

const quota = (key: string, fallback: number) => {
  const n = Number(process.env[key]);
  return process.env[key] && Number.isFinite(n) && n > 0 ? n : fallback;
};

/** Add one to a counter row and return the new count (atomic across processes). */
async function bump(period: string): Promise<number> {
  const [row] = await db
    .insert(emailCounters)
    .values({ period, sent: 1 })
    .onConflictDoUpdate({ target: emailCounters.period, set: { sent: dsql`${emailCounters.sent} + 1` } })
    .returning({ sent: emailCounters.sent });
  return row?.sent ?? 0;
}

/**
 * Count one email sent today and this month (all processes share the rows) and alert when the email provider's quota
 * is 70%, 90% and 100% used. Resend's free plan: 100 a day, 3,000 a month (RESEND_DAILY_QUOTA / RESEND_MONTHLY_QUOTA).
 */
async function countEmailSent(): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  const month = day.slice(0, 7);
  const rows = await db
    .insert(emailCounters)
    .values([
      { period: day, sent: 1 },
      { period: month, sent: 1 },
    ])
    .onConflictDoUpdate({ target: emailCounters.period, set: { sent: dsql`${emailCounters.sent} + 1` } })
    .returning({ period: emailCounters.period, sent: emailCounters.sent });
  for (const r of rows) {
    const daily = r.period.length === 10;
    const limit = daily ? quota("RESEND_DAILY_QUOTA", 100) : quota("RESEND_MONTHLY_QUOTA", 3000);
    const marks = [0.7, 0.9, 1].map((f) => Math.ceil(limit * f));
    if (marks.includes(r.sent)) {
      alert(`email-quota-${daily ? "day" : "month"}-${r.sent}`, `Sign-in emails ${daily ? "today" : "this month"}: ${r.sent} of ${limit} (${Math.round((r.sent / limit) * 100)}% of the email quota). Raise the Resend plan before sign-ins start failing.`);
    }
  }
}

/* ---------------- sending ---------------- */

/**
 * Development without email set up: the latest sign-in link per address, kept in memory so the sign-in page can
 * offer it (app/api/dev/sign-in-link). Never used in production or once RESEND_API_KEY is set.
 */
const devLinks: Map<string, { url: string; at: number }> = ((globalThis as { __kivoDevLinks?: Map<string, { url: string; at: number }> }).__kivoDevLinks ??= new Map());

/** The sign-in link last made for `email` in development without email (null in production or with Resend). */
export function devSignInLink(email: string): string | null {
  if (process.env.NODE_ENV === "production" || process.env.RESEND_API_KEY) return null;
  const hit = devLinks.get(email.trim().toLowerCase());
  return hit && Date.now() - hit.at < 10 * 60_000 ? hit.url : null;
}

/** Sign-in emails. Uses Resend when RESEND_API_KEY is set; in development the link is printed to the console. */
export async function sendMagicLinkEmail(email: string, url: string): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "production") throw new Error("Email is not configured (RESEND_API_KEY)");
    devLinks.set(email.trim().toLowerCase(), { url, at: Date.now() });
    console.log(`\n┌─ KivoEdit sign-in link for ${email}\n│  ${url}\n└─ (set RESEND_API_KEY to send real emails)\n`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || "KivoEdit <login@example.com>",
      to: [email],
      subject: "Your KivoEdit sign-in link",
      text: `Sign in to KivoEdit:\n\n${url}\n\nThis link expires in 10 minutes. If you didn't ask for it, ignore this email.`,
      html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:24px">
        <h2 style="margin:0 0 12px">Sign in to KivoEdit</h2>
        <p style="color:#555">Click the button to sign in. The link expires in 10 minutes.</p>
        <p><a href="${url}" style="display:inline-block;background:#0075FD;color:#ffffff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:600">Sign in</a></p>
        <p style="color:#999;font-size:13px">If you didn't ask for this, you can ignore this email.</p></div>`,
    }),
  });
  if (!res.ok) {
    if (res.status === 429) alert("email-quota-hit", "Resend refused a sign-in email with 429 (rate limit or quota reached): people can't sign in by email.");
    throw new Error(`Email failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  }
  await countEmailSent().catch((e) => console.error(`[email] couldn't count the send: ${e instanceof Error ? e.message : e}`));
}

/* ---------------- "your video is ready" ---------------- */

/**
 * Email that a long edit is ready (the worker sends it when an edit took over 3 minutes and nobody had the editor open
 * at the end). Never more than one per person per half hour, READY_EMAILS_PER_DAY (default 20) a day, and none once
 * today's emails pass 60% of the provider's daily quota, so sign-in links always have room. Counts live in Postgres
 * (email_counters), keyed by a hash of the address, never the address itself. In development without email the email
 * is printed instead.
 */
export async function sendReadyEmail(email: string, title: string, url: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const subject = "Your video is ready";
  const text = `"${title}" is ready to watch and download:\n\n${url}\n\nYou get this email when an edit takes more than 3 minutes and you've left the page.`;
  if (!key) {
    if (process.env.NODE_ENV !== "production") console.log(`\n┌─ KivoEdit email to ${email}: ${subject}\n│  ${text.split("\n").join("\n│  ")}\n└─ (set RESEND_API_KEY to send real emails)\n`);
    return false;
  }
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const halfHour = Math.floor((now.getUTCHours() * 60 + now.getUTCMinutes()) / 30);
  const [today] = await db.select({ sent: emailCounters.sent }).from(emailCounters).where(eq(emailCounters.period, day));
  if ((today?.sent ?? 0) >= quota("RESEND_DAILY_QUOTA", 100) * 0.6) return false;
  if ((await bump(`ready/${day}/${halfHour}/${emailKey(email)}`)) !== 1) return false;
  if ((await bump(`ready/${day}/day`)) > quota("READY_EMAILS_PER_DAY", 20)) return false;
  const safe = title.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || "KivoEdit <login@example.com>",
      to: [email],
      subject,
      text,
      html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:24px">
        <h2 style="margin:0 0 12px">Your video is ready</h2>
        <p style="color:#555">&ldquo;${safe}&rdquo; is ready to watch and download.</p>
        <p><a href="${url}" style="display:inline-block;background:#0075FD;color:#ffffff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:600">Open it</a></p>
        <p style="color:#999;font-size:13px">You get this email when an edit takes more than 3 minutes and you've left the page.</p></div>`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend answered ${res.status}`);
  await countEmailSent().catch(() => undefined);
  return true;
}

/* ---------------- alert emails ---------------- */

/** Who gets alert emails: ALERT_EMAIL, else the first address in ADMIN_EMAILS, else in FOUNDER_EMAILS. */
export function alertRecipient(): string | null {
  for (const name of ["ALERT_EMAIL", "ADMIN_EMAILS", "FOUNDER_EMAILS"]) {
    const first = (process.env[name] ?? "").split(",").map((s) => s.trim()).find(Boolean);
    if (first) return first;
  }
  return null;
}

/** "KivoEdit <login@kivoedit.com>" -> "KivoEdit alerts <alerts@kivoedit.com>": any address on the verified domain works. */
export function alertSender(from = process.env.EMAIL_FROM ?? ""): string | null {
  const domain = /@([^>\s]+)/.exec(from)?.[1];
  return domain ? `KivoEdit alerts <alerts@${domain}>` : null;
}

/**
 * Email an alert through Resend (the account that sends the sign-in links). Each key goes out once per 6-hour slot of
 * the UTC day, and at most ALERT_EMAILS_PER_DAY (default 10) alert emails a day. The counts live in Postgres
 * (email_counters rows "alert/<day>/<slot>/<key>" and "alert/<day>/day"), so they hold across processes and restarts:
 * a process that crashes in a loop can't send an email per restart, and alerts can't use up the sign-in links' quota.
 * If the database can't be reached, nothing is sent (the server's own monitor still emails about a down container).
 */
export async function sendAlertEmail(key: string, text: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const to = alertRecipient();
  const from = alertSender();
  if (!apiKey || !to || !from) return;
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const slot = Math.floor(now.getUTCHours() / 6);
  try {
    if ((await bump(`alert/${day}/${slot}/${key.slice(0, 80)}`)) !== 1) return;
    if ((await bump(`alert/${day}/day`)) > quota("ALERT_EMAILS_PER_DAY", 10)) return;
  } catch (e) {
    console.error(`[alert] email skipped, the count couldn't be checked: ${e instanceof Error ? e.message : e}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [to],
      subject: `KivoEdit alert: ${key}`,
      text: `${text}\n\nProblem: ${key}\nTime: ${now.toISOString()}\n\nSent at most once every 6 hours per problem. Logs: docker compose logs web worker | grep '[alert]'`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend answered ${res.status}`);
  await countEmailSent().catch(() => undefined);
}
