import { json, requireUser, route } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";
import { manageUrl } from "@/lib/billing";

/** POST /api/billing/portal — Whop page to manage the membership (payment method, receipts). */
export const POST = route(async () => {
  const user = await requireUser();
  rateLimit("account", user.id);
  return json({ url: await manageUrl(user.id) });
});
