import { json, requireUser, route } from "@/lib/api";
import { billingEnabled, planIdFor, subscriptionSummary, trialAvailable } from "@/lib/billing";
import { TRIAL } from "@/lib/plans";
import { quota } from "@/lib/usage";

/** GET /api/me — current user, plan, usage and subscription. */
export const GET = route(async () => {
  const user = await requireUser();
  const [q, subscription, trialOk] = await Promise.all([quota(user.id), subscriptionSummary(user.id), trialAvailable(user.id)]);
  const enabled = billingEnabled();
  return json({
    user: { id: user.id, name: user.name, email: user.email, image: user.image },
    plan: q.plan,
    // Listed in FOUNDER_EMAILS while checkout is off: Pro's limits with no subscription (lib/access.ts).
    founder: q.founder,
    // Invited to the private test while checkout is off: the trial plan's limits with no subscription (lib/access.ts).
    beta: q.beta,
    usage: { used: q.used, limit: q.limit, remaining: q.remaining, period: q.plan.period, trial: q.trial, since: q.since?.toISOString() ?? null, renewsAt: q.renewsAt?.toISOString() ?? null, directed: q.directed, chat: q.chat },
    subscription,
    billing: {
      enabled,
      provider: "whop",
      inr: false,
      yearly: enabled && Boolean(planIdFor("creator", "year", "usd")),
      testMode: process.env.WHOP_ENVIRONMENT === "sandbox",
      // The $1 trial: shown only to people who can still take it (new members, trial plan configured).
      trial: { available: trialOk, price: TRIAL.price, days: TRIAL.days, videos: TRIAL.videos },
    },
    devPlanSwitch: process.env.ALLOW_DEV_PLAN_SWITCH === "true" && process.env.NODE_ENV !== "production",
  });
});
