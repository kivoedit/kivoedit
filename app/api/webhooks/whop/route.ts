import { HttpError, json } from "@/lib/api";
import { handleWebhook, verifyWebhook } from "@/lib/billing";

/**
 * POST /api/webhooks/whop — membership events from Whop.
 * Signature-verified (Standard Webhooks) and idempotent by webhook-id. Non-2xx makes Whop retry.
 */
export const runtime = "nodejs";

export async function POST(req: Request) {
  const raw = await req.text();
  try {
    const event = verifyWebhook(raw, req.headers);
    const result = await handleWebhook(req.headers.get("webhook-id") ?? "", event);
    console.log(`[billing] ${event.type} -> ${result}`);
    return json({ ok: true, result });
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error("[billing] webhook failed", e);
    return json({ error: "Webhook processing failed" }, 500);
  }
}
