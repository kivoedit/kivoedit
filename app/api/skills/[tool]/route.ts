import { HttpError, requireUser, route } from "@/lib/api";
import { SKILL_TOOLS, skillFile, type SkillTool } from "@/lib/skills";
import { userPlan } from "@/lib/usage";

/**
 * GET /api/skills/:tool — the KivoEdit skill for Claude, Claude Code, Cursor or Codex, with this deployment's MCP
 * address filled in. Included with every paid plan (Agent, Creator, Pro).
 */
export const GET = route(async (req: Request, ctx: { params: Promise<{ tool: string }> }) => {
  const user = await requireUser();
  const { tool } = await ctx.params;
  if (!(SKILL_TOOLS as readonly string[]).includes(tool)) throw new HttpError(404, "Unknown skill.");
  const plan = await userPlan(user.id);
  if (plan.id === "free") throw new HttpError(402, "Agent skills come with every paid plan — the Agent plan is the cheapest way in.", "plan");
  const appUrl = (process.env.APP_URL || new URL(req.url).origin).replace(/\/$/, "");
  const f = skillFile(tool as SkillTool, appUrl);
  const bytes = typeof f.data === "string" ? new TextEncoder().encode(f.data) : f.data;
  return new Response(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: f.type }), {
    headers: {
      "Content-Type": f.type,
      "Content-Disposition": `attachment; filename="${f.filename}"`,
      "Cache-Control": "no-store",
    },
  });
});
