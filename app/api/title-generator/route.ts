import { HttpError, json, parseBody, requireUser, route } from "@/lib/api";
import { chargeCreatorTool, creatorToolAccess, creatorToolRequest, generateCreatorTool } from "@/lib/creator-tools";
import { rateLimit } from "@/lib/ratelimit";

/** POST /api/title-generator — Creator+Pro/admin only, server-side (lib/creator-tools.ts). Needs "creator-tools" ratelimit rule. */
export const POST = route(async (req: Request) => {
  const user = await requireUser();
  const access = await creatorToolAccess(user.id, user.email);
  if (!access.allowed) throw new HttpError(403, "This tool is included with Creator and Pro.", "creator_tool_paid_only");
  if (access.remaining !== null && access.remaining <= 0)
    throw new HttpError(429, `You've used this month's Creator Tools generations on ${access.planName}. They reset next month.`, "creator_tool_limit");
  rateLimit("creator-tools", user.id);
  const body = await parseBody(req, creatorToolRequest);
  const result = await generateCreatorTool("title-generator", body);
  await chargeCreatorTool(user.id);
  return json({ ...result, remaining: access.remaining === null ? null : access.remaining - 1 });
});
