import { json, requireUser, route } from "@/lib/api";
import { billingEnabled, planIdFor, subscriptionSummary } from "@/lib/billing";
import { quota } from "@/lib/usage";

/** GET /api/me — current user, plan, usage and subscription. */
export const GET = route(async () => {
  const user = await requireUser();
  const [q, subscription] = await Promise.all([quota(user.id), subscriptionSummary(user.id)]);
  const enabled = billingEnabled();
  return json({
    user: { id: user.id, name: user.name, email: user.email, image: user.image },
    plan: q.plan,
    usage: { used: q.used, limit: q.limit, remaining: q.remaining, period: q.plan.period, since: q.since?.toISOString() ?? null, renewsAt: q.renewsAt?.toISOString() ?? null },
    subscription,
    billing: {
      enabled,
      provider: "whop",
      // Optional INR-priced plans for buyers in India.
      inr: enabled && Boolean(process.env.WHOP_PLAN_CREATOR_MONTHLY_INR),
      yearly: enabled && Boolean(planIdFor("creator", "year", "usd")),
      testMode: process.env.WHOP_ENVIRONMENT === "sandbox",
    },
    devPlanSwitch: process.env.ALLOW_DEV_PLAN_SWITCH === "true" && process.env.NODE_ENV !== "production",
  });
});
