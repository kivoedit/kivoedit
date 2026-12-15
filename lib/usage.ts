import { and, eq, gte, inArray, sql as dsql } from "drizzle-orm";
import { db, withUserLock, type Exec } from "@/db";
import { subscriptions, usage, user } from "@/db/schema";
import { effectivePlan, isFounder } from "./access";
import { trialPlanId } from "./billing-config";
import { newId } from "./id";
import { chatLimit, directedLimit, onTrialPeriod, planOf, TRIAL, type Plan } from "./plans";

export const currentPeriod = (d = new Date()) => d.toISOString().slice(0, 7);

/** The plan a user's limits come from: their own, or Pro for a founder while checkout is off (lib/access.ts). */
export async function userPlan(userId: string): Promise<Plan> {
  const [row] = await db.select({ plan: user.plan, email: user.email }).from(user).where(eq(user.id, userId));
  return effectivePlan(planOf(row?.plan), row?.email);
}

/**
 * Start of the window paid-plan quotas count from:
 * the subscription's current billing period (monthly plans), else the start of the calendar month
 * (yearly plans get a fresh monthly allowance on the 1st).
 */
function quotaWindowStart(periodStart: Date | null | undefined, now = new Date()): Date {
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  if (periodStart && now.getTime() - periodStart.getTime() < 35 * 86_400_000 && periodStart <= now) return periodStart;
  return monthStart;
}

/** When the window starts again: the next billing period, else the 1st of next month (UTC). Null with no plan. */
function windowEnds(plan: Plan, since: Date | null, renewsAt: Date | null, now = new Date()): Date | null {
  if (plan.period === "lifetime") return null;
  const monthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
  if (since && since.getTime() !== monthStart && renewsAt && renewsAt > now) return renewsAt;
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
}

/**
 * The usage reason of a video KivoEdit's AI director made. Its row has delta 0, so it never changes the videos count:
 * it counts against the plan's directedEdits instead (quota's `directed`).
 */
export const DIRECTED = "director";

/**
 * The usage reason of an AI chat change: a request in words that made a new version. Its row has delta 0 too: it counts
 * against the plan's chatChanges (quota's `chat`), not its videos.
 */
export const CHAT_CHANGE = "chat-change";

/**
 * Videos used in the plan's window: the current billing period (no plan has none to use: lib/plans.ts). A founder (while
 * checkout is off) gets Pro's monthly allowance. The $1 trial is held to TRIAL.videos until its first paid month,
 * which starts a new window with the plan's full allowance. `directed`: the videos the AI director made in the same
 * window, against the plan's directedEdits (the trial's held to its videos too); `chat`: the AI chat changes made in it,
 * against the plan's chatChanges (the trial's held to its videos' free changes); `resets`: when the window starts again.
 */
export async function quota(userId: string, exec: Exec = db) {
  const [row] = await exec.select({ plan: user.plan, email: user.email, periodStart: user.planPeriodStart, renewsAt: user.planRenewsAt }).from(user).where(eq(user.id, userId));
  const founder = isFounder(row?.email);
  const own = planOf(row?.plan);
  // Pro for a founder, the trial's plan for an invited tester while checkout is off (lib/access.ts), else their own.
  const plan = effectivePlan(own, row?.email);
  const beta = !founder && plan.id !== own.id;
  const since = plan.period === "lifetime" ? null : quotaWindowStart(row?.periodStart);
  const [sum] = await exec
    .select({
      n: dsql<number>`coalesce(sum(${usage.delta}), 0)::int`,
      directed: dsql<number>`(count(*) filter (where ${usage.reason} = ${DIRECTED}))::int`,
      chat: dsql<number>`(count(*) filter (where ${usage.reason} = ${CHAT_CHANGE}))::int`,
    })
    .from(usage)
    .where(since ? and(eq(usage.userId, userId), gte(usage.createdAt, since)) : eq(usage.userId, userId));
  const used = Math.max(0, sum?.n ?? 0);
  const trial = !founder && plan.id !== "free" && (await onTrial(userId, exec));
  const limit = trial ? Math.min(plan.videos, TRIAL.videos) : plan.videos;
  const renewsAt = row?.renewsAt ?? null;
  const directed = { used: Math.max(0, sum?.directed ?? 0), limit: directedLimit(plan, trial) };
  const chat = { used: Math.max(0, sum?.chat ?? 0), limit: chatLimit(plan, trial) };
  return {
    plan,
    founder,
    /** Invited to the private test with no plan while checkout is off: the trial plan's limits (lib/access.ts). */
    beta,
    trial,
    used,
    limit,
    remaining: Math.max(0, limit - used),
    directed: { ...directed, remaining: Math.max(0, directed.limit - directed.used) },
    chat: { ...chat, remaining: Math.max(0, chat.limit - chat.used) },
    since,
    renewsAt,
    resets: windowEnds(plan, since, renewsAt),
  };
}

/** Statuses that keep paid features on (lib/billing.ts ENTITLED; that module loads the Whop SDK, so not imported). */
const PAID_UP = ["active", "trialing", "past_due", "canceling"];

/** On the $1 trial (lib/plans.ts onTrialPeriod), from the subscriptions that keep paid features on. */
async function onTrial(userId: string, exec: Exec): Promise<boolean> {
  const subs = await exec
    .select({ status: subscriptions.status, productId: subscriptions.productId, start: subscriptions.currentPeriodStart, end: subscriptions.currentPeriodEnd })
    .from(subscriptions)
    .where(and(eq(subscriptions.userId, userId), inArray(subscriptions.status, PAID_UP)));
  return onTrialPeriod(subs, trialPlanId());
}

/**
 * Count a video the AI director made against the plan's directedEdits (worker/process.ts, once the video is saved).
 * Only made videos count: a director that fails, or a job that fails, uses none.
 */
export async function chargeDirected(userId: string, projectId: string, jobId: string, exec: Exec = db) {
  await exec.insert(usage).values({ id: newId("u"), userId, projectId, jobId, delta: 0, reason: DIRECTED, period: currentPeriod() });
}

/**
 * Count an AI chat change against the plan's chatChanges (worker/process.ts, once its version is saved). Only changes
 * that made a version count: an answer without a change, or a failed job, uses none. Once per job, so a job that runs
 * again (a retry) isn't counted twice.
 */
export async function chargeChat(userId: string, projectId: string, jobId: string, exec: Exec = db) {
  const [counted] = await exec.select({ id: usage.id }).from(usage).where(and(eq(usage.jobId, jobId), eq(usage.reason, CHAT_CHANGE))).limit(1);
  if (counted) return;
  await exec.insert(usage).values({ id: newId("u"), userId, projectId, jobId, delta: 0, reason: CHAT_CHANGE, period: currentPeriod() });
}

/** Reserve videos when a job is queued; refunded automatically if the job fails. */
export async function charge(userId: string, projectId: string, jobId: string, videos: number, reason: string, exec: Exec = db) {
  if (videos <= 0) return;
  await exec.insert(usage).values({ id: newId("u"), userId, projectId, jobId, delta: videos, reason, period: currentPeriod() });
}

/**
 * Settle a job: keep `delivered` videos charged and refund the rest of what it reserved. Computed from the job's own
 * ledger rows, so calling it again (worker retry, crash recovery, a second failure path) never refunds twice.
 */
export async function settleJob(userId: string, projectId: string, jobId: string, delivered: number, reason: string) {
  await withUserLock(userId, async (tx) => {
    const [row] = await tx.select({ n: dsql<number>`coalesce(sum(${usage.delta}), 0)::int` }).from(usage).where(eq(usage.jobId, jobId));
    const extra = (row?.n ?? 0) - Math.max(0, delivered);
    if (extra > 0) await tx.insert(usage).values({ id: newId("u"), userId, projectId, jobId, delta: -extra, reason, period: currentPeriod() });
  });
}
