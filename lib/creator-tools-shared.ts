/** Creator Tools (LAKAI-style batch 1) — shared types, client-safe. Separate tools, not connected to AI editing. */
export type CreatorToolId = "scriptwriter" | "title-generator" | "viral-check";
export interface ToolItem { text: string; meta?: string }
export interface ToolSection { heading: string; items: ToolItem[] }
export interface CreatorToolResult { matchedTo: string; sections: ToolSection[] }
export interface CreatorToolResponse extends CreatorToolResult { remaining: number | null }
export const CREATOR_TOOLS = [
  { id: "scriptwriter", path: "/scriptwriter", name: "AI Scriptwriter", tagline: "Type an idea. Get a full Shorts script.", blurb: "Hook, pattern interrupts, payoff and call to action — a complete short-form script in the tone your topic needs, ready to shoot or paste into your editor." },
  { id: "title-generator", path: "/title-generator", name: "Title Generator", tagline: "Titles scored for clicks.", blurb: "Ten title options for your video, each scored for click potential with the reason why — pick the strongest, not the first." },
  { id: "viral-check", path: "/viral-check", name: "Viral Check", tagline: "Will it pop? Check before you post.", blurb: "Paste your idea, hook or script. Get scores for hook, title, retention and CTA, the weak points, hook rewrites and an action plan." },
] as const;
