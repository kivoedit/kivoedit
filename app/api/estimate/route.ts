import { z } from "zod";
import { DESIGNS } from "@/engine/types";
import { json, parseBody, requireUser, route } from "@/lib/api";
import { estimateNew } from "@/lib/job-live";
import { rateLimit } from "@/lib/ratelimit";
import { userPlan } from "@/lib/usage";

const Body = z.object({
  /** All the footage, seconds; null for links or lengths not read yet. */
  seconds: z.number().min(0).max(6 * 3600).nullable(),
  /** The finished video, seconds; null when the AI decides. */
  length: z.number().min(1).max(3600).nullable(),
  design: z.enum(DESIGNS).nullable(),
  cutfx: z.boolean().default(false),
  intro: z.boolean().default(false),
  takes: z.number().int().min(1).max(20).default(1),
  reference: z.boolean().default(false),
});

/**
 * POST /api/estimate: how long an edit would take before it's created, and the wait for the edits ahead of it (the
 * composer's "takes about 3–5 min"). Learned from finished edits, like the status screen's time left (lib/eta.ts).
 */
export const POST = route(async (req: Request) => {
  const user = await requireUser();
  rateLimit("estimate", user.id);
  const b = await parseBody(req, Body);
  const plan = await userPlan(user.id);
  const r = await estimateNew({
    priority: plan.priority,
    inputSeconds: b.seconds,
    outputSeconds: b.length,
    look: b.design,
    cutfx: b.cutfx,
    intro: b.intro,
    takes: b.takes,
    reference: b.reference,
  });
  const res = json(r);
  res.headers.set("Cache-Control", "private, no-store");
  return res;
});
