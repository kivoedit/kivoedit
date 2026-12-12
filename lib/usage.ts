import { and, eq, gte, inArray, sql as dsql } from "drizzle-orm";
import { db, withUserLock, type Exec } from "@/db";
import { subscriptions, usage, user } from "@/db/schema";
import { effectivePlan, isFounder } from "./access";
import { trialPlanId } from "./billing-config";
import { newId } from "./id";
import { planOf, PLANS, TRIAL, type Plan } from "./plans";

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

/**
 * Videos used in the plan's window: lifetime for Free, the current billing period for paid plans. A founder (while
 * checkout is off) gets Pro's monthly allowance. The $1 trial is held to TRIAL.videos until its first paid month,
 * which starts a new window with the plan's full allowance.
 */
export async function quota(userId: string, exec: Exec = db) {
  const [row] = await exec.select({ plan: user.plan, email: user.email, periodStart: user.planPeriodStart, renewsAt: user.planRenewsAt }).from(user).where(eq(user.id, userId));
  const founder = isFounder(row?.email);
  const plan = founder ? PLANS.pro : planOf(row?.plan);
  const since = plan.period === "lifetime" ? null : quotaWindowStart(row?.periodStart);
  const [sum] = await exec
    .select({ n: dsql<number>`coalesce(sum(${usage.delta}), 0)::int` })
    .from(usage)
    .where(since ? and(eq(usage.userId, userId), gte(usage.createdAt, since)) : eq(usage.userId, userId));
  const used = Math.max(0, sum?.n ?? 0);
  const trial = !founder && plan.id !== "free" && (await onTrial(userId, exec));
  const limit = trial ? Math.min(plan.videos, TRIAL.videos) : plan.videos;
  return { plan, founder, trial, used, limit, remaining: Math.max(0, limit - used), since, renewsAt: row?.renewsAt ?? null };
}

/** Statuses that keep paid features on (lib/billing.ts ENTITLED; that module loads the Whop SDK, so not imported). */
const PAID_UP = ["active", "trialing", "past_due", "canceling"];

/**
 * On the $1 trial: every subscription that keeps paid features on is the trial, still in its first, trial-length
 * period (Whop may report a paid-$1 trial as trialing or as active, so the period's length decides either way).
 */
async function onTrial(userId: string, exec: Exec): Promise<boolean> {
  const subs = await exec
    .select({ status: subscriptions.status, productId: subscriptions.productId, start: subscriptions.currentPeriodStart, end: subscriptions.currentPeriodEnd })
    .from(subscriptions)
    .where(and(eq(subscriptions.userId, userId), inArray(subscriptions.status, PAID_UP)));
  const variant = trialPlanId();
  const trialLength = (TRIAL.days + 1) * 86_400_000;
  return (
    subs.length > 0 &&
    subs.every((s) => s.status === "trialing" || (variant !== undefined && s.productId === variant && s.start !== null && s.end !== null && s.end.getTime() - s.start.getTime() <= trialLength))
  );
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
