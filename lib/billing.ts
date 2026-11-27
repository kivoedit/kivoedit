import { WhopClient, WhopEnvironment } from "@whop/sdk";
import { unwrapWebhook, WebhookVerificationError } from "@whop/sdk/helpers";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/db";
import { subscriptions, user as userTable, webhookEvents } from "@/db/schema";
import { HttpError } from "./api";
import { newId } from "./id";
import { PLAN_RANK, TRIAL, type PlanId } from "./plans";

/**
 * Billing with Whop. Plans ("variants", plan_…) are created in the Whop dashboard; their ids come from env vars,
 * so prices change without code changes. Whop is the source of truth: plans change only from verified webhooks.
 */

export type PaidPlan = Exclude<PlanId, "free">;
export type Interval = "month" | "year";
export type Currency = "usd" | "inr";

const PAID: PaidPlan[] = ["agent", "creator", "pro"];
const INTERVALS: Interval[] = ["month", "year"];
const RANK: Record<string, number> = PLAN_RANK;
/** Membership statuses that keep paid features on. `canceling` = cancelled at period end, still paid up. */
export const ENTITLED = ["active", "trialing", "past_due", "canceling"];

const envKey = (plan: PaidPlan, interval: Interval) => `WHOP_PLAN_${plan.toUpperCase()}_${interval === "month" ? "MONTHLY" : "YEARLY"}`;

/** Whop plan id for a KivoEdit plan. INR-priced plans are optional; USD is the fallback. */
export function planIdFor(plan: PaidPlan, interval: Interval, currency: Currency): string | undefined {
  const key = envKey(plan, interval);
  return (currency === "inr" ? process.env[`${key}_INR`] : undefined) || process.env[key] || undefined;
}

export function voltPlanFor(whopPlanId: string): { plan: PaidPlan; interval: Interval } | null {
  // The $1 trial plan is Creator, billed monthly after the trial.
  if (whopPlanId && whopPlanId === trialPlanId()) return { plan: TRIAL.plan, interval: "month" };
  for (const plan of PAID) {
    for (const interval of INTERVALS) {
      const key = envKey(plan, interval);
      if (process.env[key] === whopPlanId || process.env[`${key}_INR`] === whopPlanId) return { plan, interval };
    }
  }
  return null;
}

export const billingEnabled = () => Boolean(process.env.WHOP_API_KEY && planIdFor("creator", "month", "usd"));
/** Whop plan for the $1 trial (initial price $1, trial period, then Creator monthly). Optional. */
export const trialPlanId = () => process.env.WHOP_PLAN_TRIAL || undefined;

/** The $1 trial is for new members: anyone who has ever had a KivoEdit subscription (a trial included) can't start another. */
export async function trialAvailable(userId: string): Promise<boolean> {
  if (!billingEnabled() || !trialPlanId()) return false;
  const [any] = await db.select({ id: subscriptions.id }).from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1);
  return !any;
}

/** Checkout for the $1 trial. */
export async function startTrialCheckout(u: { id: string; email: string }): Promise<{ url: string }> {
  const api = whop();
  const variantId = trialPlanId();
  if (!variantId) throw new HttpError(400, "The $1 trial isn't available right now — pick a plan instead.", "trial_unavailable");
  if (!(await trialAvailable(u.id))) throw new HttpError(400, "The $1 trial is for new members — pick a plan instead.", "trial_used");
  const config = await api.checkoutConfigurations.create({
    variant_id: variantId,
    metadata: { user_id: u.id, plan: TRIAL.plan, interval: "month", email: u.email, trial: "1" },
    redirect_url: `${appUrl()}/app/billing?checkout=success`,
  });
  if (!config.purchase_url) throw new HttpError(502, "Couldn't start checkout. Please try again.");
  return { url: config.purchase_url };
}
const appUrl = () => (process.env.APP_URL || "http://localhost:3100").replace(/\/$/, "");

let client: WhopClient | null = null;
function whop(): WhopClient {
  if (!billingEnabled()) throw new HttpError(503, "Payments aren't set up yet. Please try again soon.", "billing_disabled");
  return (client ??= new WhopClient({
    token: process.env.WHOP_API_KEY!,
    environment: process.env.WHOP_ENVIRONMENT === "sandbox" ? WhopEnvironment.Sandbox : WhopEnvironment.Production,
  }));
}

type SubRow = typeof subscriptions.$inferSelect;

async function entitledSubs(userId: string): Promise<SubRow[]> {
  return db
    .select()
    .from(subscriptions)
    .where(and(eq(subscriptions.userId, userId), inArray(subscriptions.status, ENTITLED)))
    .orderBy(desc(subscriptions.updatedAt));
}
/** Highest plan first; on a tie, the one that keeps renewing. */
const byRank = (a: SubRow, b: SubRow) => (RANK[b.plan] ?? 0) - (RANK[a.plan] ?? 0) || Number(a.status === "canceling") - Number(b.status === "canceling");

/**
 * Start a purchase: a Whop checkout link for the chosen plan.
 * Switching plans also goes through checkout; when the new membership activates, the old one
 * automatically stops renewing (see syncMembership), so nobody keeps paying for two plans.
 */
export async function startCheckout(u: { id: string; email: string }, plan: PaidPlan, interval: Interval, currency: Currency): Promise<{ url: string }> {
  const api = whop();
  const variantId = planIdFor(plan, interval, currency);
  if (!variantId) throw new HttpError(400, interval === "year" ? "Yearly billing isn't available yet — pick monthly." : "That plan isn't available yet.");
  const subs = await entitledSubs(u.id);
  if (subs.some((s) => s.productId === variantId && s.status !== "canceling")) throw new HttpError(400, "You're already on this plan.");

  const config = await api.checkoutConfigurations.create({
    variant_id: variantId,
    metadata: { user_id: u.id, plan, interval, email: u.email },
    redirect_url: `${appUrl()}/app/billing?checkout=success`,
  });
  if (!config.purchase_url) throw new HttpError(502, "Couldn't start checkout. Please try again.");
  return { url: config.purchase_url };
}

/** Cancel at the end of the paid period (access continues until then), or resume a scheduled cancellation. */
export async function setCancelAtPeriodEnd(userId: string, cancel: boolean) {
  const api = whop();
  const subs = (await entitledSubs(userId)).sort(byRank);
  const sub = subs.find((s) => (cancel ? s.status !== "canceling" : s.status === "canceling"));
  if (!sub) throw new HttpError(400, cancel ? "You don't have a plan that renews." : "Nothing to resume.");
  if (cancel) await api.memberships.cancel({ id: sub.providerSubscriptionId, cancel_at_period_end: true });
  else await api.memberships.update({ id: sub.providerSubscriptionId, cancel_at_period_end: false });
  // Reflect immediately; the webhook confirms shortly after.
  await db
    .update(subscriptions)
    .set({ cancelAtPeriodEnd: cancel, status: cancel ? "canceling" : "active", updatedAt: new Date() })
    .where(eq(subscriptions.id, sub.id));
}

/** Whop's page for this membership (payment method, receipts). */
export async function manageUrl(userId: string): Promise<string> {
  const [best] = (await entitledSubs(userId)).sort(byRank);
  const [latest] = best ? [best] : await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).orderBy(desc(subscriptions.updatedAt)).limit(1);
  if (!latest) throw new HttpError(400, "You don't have a billing account yet — pick a plan first.");
  return latest.manageUrl || "https://whop.com/@me/settings/memberships/";
}

/* ---------------- webhooks ---------------- */

export interface WebhookEnvelope {
  type: string;
  timestamp?: string;
  data: Record<string, unknown>;
}

/** Verify Whop's Standard Webhooks signature (webhook-id / webhook-timestamp / webhook-signature). */
export function verifyWebhook(raw: string, headers: Headers): WebhookEnvelope {
  const secret = process.env.WHOP_WEBHOOK_SECRET;
  if (!secret) throw new HttpError(503, "Webhook secret not configured.");
  try {
    return unwrapWebhook<WebhookEnvelope>(raw, {
      key: secret,
      headers: {
        "webhook-id": headers.get("webhook-id") ?? "",
        "webhook-timestamp": headers.get("webhook-timestamp") ?? "",
        "webhook-signature": headers.get("webhook-signature") ?? "",
      },
    });
  } catch (e) {
    if (e instanceof WebhookVerificationError) throw new HttpError(401, "Invalid webhook signature.");
    throw e;
  }
}

interface MembershipData {
  id: string;
  status: string;
  variant_id?: string;
  user_id?: string | null;
  cancel_at_period_end?: boolean;
  current_period_start?: string | null;
  current_period_end?: string | null;
  manage_url?: string | null;
  metadata?: Record<string, unknown>;
  renewal_price?: { currency?: string } | null;
  initial_price?: { currency?: string } | null;
  created_at?: string;
  updated_at?: string;
}

/** Apply one verified event. Idempotent: the same webhook-id is only ever applied once. */
export async function handleWebhook(webhookId: string, event: WebhookEnvelope): Promise<"applied" | "duplicate" | "ignored"> {
  const inserted = await db.insert(webhookEvents).values({ id: webhookId || newId("evt"), provider: "whop", type: event.type }).onConflictDoNothing().returning({ id: webhookEvents.id });
  if (!inserted.length) return "duplicate";
  if (!event.type.startsWith("membership.")) return "ignored";
  const data = event.data as unknown as MembershipData;
  const at = new Date(event.timestamp ?? data.updated_at ?? Date.now());
  await syncMembership(data, at, event.type);
  return "applied";
}

async function syncMembership(m: MembershipData, eventAt: Date, type: string) {
  const [existing] = await db.select().from(subscriptions).where(eq(subscriptions.providerSubscriptionId, m.id));
  // Ignore events older than what we've already applied (webhooks can arrive out of order).
  if (existing?.lastEventAt && existing.lastEventAt > eventAt) return;

  const meta = (m.metadata ?? {}) as Record<string, string>;
  const mapped = (m.variant_id ? voltPlanFor(m.variant_id) : null) ?? (PAID.includes(meta.plan as PaidPlan) ? { plan: meta.plan as PaidPlan, interval: (meta.interval as Interval) ?? "month" } : null);
  if (!mapped) {
    console.warn(`[billing] membership ${m.id}: unknown plan ${m.variant_id}`);
    return;
  }
  let userId = existing?.userId ?? meta.user_id ?? null;
  if (!userId && meta.email) {
    const [u] = await db.select({ id: userTable.id }).from(userTable).where(eq(userTable.email, String(meta.email).toLowerCase()));
    userId = u?.id ?? null;
  }
  if (!userId) {
    console.warn(`[billing] membership ${m.id}: no matching KivoEdit user`);
    return;
  }
  const [owner] = await db.select({ id: userTable.id }).from(userTable).where(eq(userTable.id, userId));
  if (!owner) return;

  const status = m.cancel_at_period_end && m.status === "active" ? "canceling" : m.status;
  const values = {
    userId,
    provider: "whop",
    providerSubscriptionId: m.id,
    providerCustomerId: m.user_id ?? null,
    productId: m.variant_id ?? existing?.productId ?? "unknown",
    plan: mapped.plan,
    interval: mapped.interval,
    currency: m.renewal_price?.currency ?? m.initial_price?.currency ?? null,
    status,
    cancelAtPeriodEnd: Boolean(m.cancel_at_period_end),
    currentPeriodStart: m.current_period_start ? new Date(m.current_period_start) : null,
    currentPeriodEnd: m.current_period_end ? new Date(m.current_period_end) : null,
    manageUrl: m.manage_url ?? existing?.manageUrl ?? null,
    lastEventAt: eventAt,
    updatedAt: new Date(),
  };
  if (existing) await db.update(subscriptions).set(values).where(eq(subscriptions.id, existing.id));
  else await db.insert(subscriptions).values({ id: newId("sub"), ...values });
  if (m.user_id) await db.update(userTable).set({ billingCustomerId: m.user_id }).where(eq(userTable.id, userId));

  // Switched plans: the new membership replaces older ones. The old one stops renewing but runs until the end of
  // the period already paid for (the user's plan is the best entitled one), so nobody loses days they paid for
  // and nobody gets billed twice going forward.
  // Only a membership's activation replaces others, and only memberships older than it — never the reverse.
  if ((status === "active" || status === "trialing") && (type === "membership.activated" || !existing)) {
    const createdAt = m.created_at ? new Date(m.created_at) : new Date();
    const others = await db
      .select()
      .from(subscriptions)
      .where(and(eq(subscriptions.userId, userId), ne(subscriptions.providerSubscriptionId, m.id), inArray(subscriptions.status, ["active", "trialing", "past_due"])));
    for (const o of others.filter((o) => o.createdAt < createdAt)) {
      try {
        if (billingEnabled()) await whop().memberships.cancel({ id: o.providerSubscriptionId, cancel_at_period_end: true, reason: "Switched to another KivoEdit plan" });
      } catch (e) {
        console.error(`[billing] couldn't stop replaced membership ${o.providerSubscriptionId}`, e);
      }
      await db.update(subscriptions).set({ status: "canceling", cancelAtPeriodEnd: true, updatedAt: new Date() }).where(eq(subscriptions.id, o.id));
    }
  }
  await recomputePlan(userId);
}

/** The user's plan = their best entitled subscription, else Free. */
export async function recomputePlan(userId: string) {
  const [best] = (await entitledSubs(userId)).sort(byRank);
  await db
    .update(userTable)
    .set({ plan: best?.plan ?? "free", planRenewsAt: best?.currentPeriodEnd ?? null, planPeriodStart: best?.currentPeriodStart ?? null, updatedAt: new Date() })
    .where(eq(userTable.id, userId));
}

/** Current subscription for the billing page. */
export async function subscriptionSummary(userId: string) {
  const entitled = (await entitledSubs(userId)).sort(byRank);
  const [sub] = entitled.length ? entitled : await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).orderBy(desc(subscriptions.updatedAt)).limit(1);
  if (!sub) return null;
  // After a switch: the plan that takes over when this one ends.
  const next = entitled.find((s) => s.id !== sub.id && s.status !== "canceling");
  return {
    next: next ? { plan: next.plan, interval: next.interval } : null,
    plan: sub.plan,
    interval: sub.interval,
    status: sub.status,
    currency: sub.currency,
    cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
    currentPeriodEnd: sub.currentPeriodEnd?.toISOString() ?? null,
  };
}
