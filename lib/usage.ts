import { and, eq, gte, sql as dsql } from "drizzle-orm";
import { db, withUserLock, type Exec } from "@/db";
import { usage, user } from "@/db/schema";
import { newId } from "./id";
import { planOf, type Plan } from "./plans";

export const currentPeriod = (d = new Date()) => d.toISOString().slice(0, 7);

export async function userPlan(userId: string): Promise<Plan> {
  const [row] = await db.select({ plan: user.plan }).from(user).where(eq(user.id, userId));
  return planOf(row?.plan);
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

/** Videos used in the plan's window: lifetime for Free, the current billing period for paid plans. */
export async function quota(userId: string, exec: Exec = db) {
  const [row] = await exec.select({ plan: user.plan, periodStart: user.planPeriodStart, renewsAt: user.planRenewsAt }).from(user).where(eq(user.id, userId));
  const plan = planOf(row?.plan);
  const since = plan.period === "lifetime" ? null : quotaWindowStart(row?.periodStart);
  const [sum] = await exec
    .select({ n: dsql<number>`coalesce(sum(${usage.delta}), 0)::int` })
    .from(usage)
    .where(since ? and(eq(usage.userId, userId), gte(usage.createdAt, since)) : eq(usage.userId, userId));
  const used = Math.max(0, sum?.n ?? 0);
  return { plan, used, limit: plan.videos, remaining: Math.max(0, plan.videos - used), since, renewsAt: row?.renewsAt ?? null };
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
