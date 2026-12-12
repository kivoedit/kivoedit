import type { PlanId } from "./plans";

/**
 * Whop settings read from the environment. Kept apart from lib/billing.ts, which loads the Whop SDK, so code that only
 * needs to know whether checkout is on (plan limits in lib/access.ts, used by the worker too) stays light.
 */

export type PaidPlan = Exclude<PlanId, "free">;
export type Interval = "month" | "year";
export type Currency = "usd" | "inr";

/** The env var holding a plan's Whop plan id, e.g. WHOP_PLAN_CREATOR_MONTHLY. */
export const whopPlanEnv = (plan: PaidPlan, interval: Interval) => `WHOP_PLAN_${plan.toUpperCase()}_${interval === "month" ? "MONTHLY" : "YEARLY"}`;

/** Whop plan id for a KivoEdit plan. INR-priced plans are optional; USD is the fallback. */
export function planIdFor(plan: PaidPlan, interval: Interval, currency: Currency): string | undefined {
  const key = whopPlanEnv(plan, interval);
  return (currency === "inr" ? process.env[`${key}_INR`] : undefined) || process.env[key] || undefined;
}

/** Whop plan for the $1 trial (initial price $1, a trial period, then Creator monthly). Optional. */
export const trialPlanId = () => process.env.WHOP_PLAN_TRIAL || undefined;

/** Checkout is on once Whop has an API key and the Creator monthly plan. */
export const billingEnabled = () => Boolean(process.env.WHOP_API_KEY && planIdFor("creator", "month", "usd"));
