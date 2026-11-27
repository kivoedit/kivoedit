import { readFileSync } from "node:fs";
import path from "node:path";
import { zip } from "./zip";

/**
 * Agent skills, one per tool, all generated from lib/skills/SKILL.md with this deployment's address filled in.
 * They're a paid-plan perk (see /api/skills/[tool]); the MCP server itself is what actually does the work.
 */
export const SKILL_TOOLS = ["claude", "claude-code", "cursor", "codex"] as const;
export type SkillTool = (typeof SKILL_TOOLS)[number];

const template = () => readFileSync(/*turbopackIgnore: true*/ path.join(process.cwd(), "lib", "skills", "SKILL.md"), "utf8");
const withUrl = (s: string, appUrl: string) => s.replaceAll("https://YOUR-KIVOEDIT-DOMAIN", appUrl.replace(/\/$/, ""));
/** The skill body without its Claude frontmatter. */
const body = (appUrl: string) => withUrl(template(), appUrl).replace(/^---[\s\S]*?---\s*/, "");

export function skillFile(tool: SkillTool, appUrl: string): { filename: string; type: string; data: string | Uint8Array } {
  const full = withUrl(template(), appUrl);
  switch (tool) {
    case "claude":
      // claude.ai / Claude Desktop → Settings → Capabilities → Skills → Upload: a zip with one folder holding SKILL.md.
      return { filename: "kivoedit-video-editor.zip", type: "application/zip", data: zip([{ name: "kivoedit-video-editor/SKILL.md", data: full }]) };
    case "claude-code":
      // Save as ~/.claude/skills/kivoedit-video-editor/SKILL.md (or .claude/skills/… inside a project).
      return { filename: "SKILL.md", type: "text/markdown; charset=utf-8", data: full };
    case "cursor":
      // Save as .cursor/rules/kivoedit.mdc — an agent-requested rule Cursor attaches when you ask for a video.
      return {
        filename: "kivoedit.mdc",
        type: "text/markdown; charset=utf-8",
        data: `---\ndescription: Edit videos with KivoEdit over MCP — raw clips or links in, captioned, beat-synced vertical video out; exact timeline edits and caption fixes.\nglobs:\nalwaysApply: false\n---\n\n${body(appUrl)}`,
      };
    case "codex":
      // Append to AGENTS.md (project or ~/.codex/AGENTS.md); Codex reads it on every task.
      return { filename: "AGENTS.md", type: "text/markdown; charset=utf-8", data: `<!-- KivoEdit video editing — added from KivoEdit → Connections -->\n\n${body(appUrl).replace(/^# KivoEdit video editor/m, "## KivoEdit video editor")}` };
  }
}
