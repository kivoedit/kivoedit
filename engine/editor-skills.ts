import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * The AI editor's skills: playbooks written in plain words that Claude reads before it edits (engine/editor-skills/*.md).
 * - "core" skills always go in: the editing grammar every style shares, and how to check a render.
 * - A "style" skill goes in for its look: its design kit, its graphics kit, its rhythm, how to pick, an example edit
 *   second by second, and the check.
 * - "general" skills (the hook, cutting, captions, motion graphics, sound) are listed by name and description. Claude
 *   reads the ones it needs with the read_skill tool.
 * - "examples" skills are more worked edits for a look (the style skill has one): listed, and read, like the general
 *   ones, only for their look.
 *
 * Each file starts with a front matter block: name, kind, description, and looks for a style or examples skill.
 */

export type SkillKind = "core" | "style" | "general" | "examples";

export interface Skill {
  name: string;
  kind: SkillKind;
  description: string;
  /** The looks a style or examples skill is for. */
  looks: string[];
  /** The playbook itself (markdown, without the front matter). */
  body: string;
}

/** Where the skills are: engine/editor-skills from where the app runs (EDITOR_SKILLS_DIR overrides). */
const skillsDir = () => path.resolve(/*turbopackIgnore: true*/ process.env.EDITOR_SKILLS_DIR || "engine/editor-skills");

let loaded: { dir: string; skills: Skill[] } | null = null;

/** Every skill, read once (sorted by name). */
export function allSkills(): Skill[] {
  const dir = skillsDir();
  if (loaded?.dir === dir) return loaded.skills;
  let files: string[] = [];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith(".md"));
  } catch {
    files = [];
  }
  const skills = files
    .map((f) => parseSkill(readFileSync(path.join(dir, f), "utf8"), f.replace(/\.md$/, "")))
    .filter((s): s is Skill => s !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
  loaded = { dir, skills };
  return skills;
}

/** One skill file: front matter (key: value lines between --- lines), then the body. */
export function parseSkill(text: string, fallbackName: string): Skill | null {
  const src = text.replace(/^﻿/, "").replace(/\r\n/g, "\n");
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(src);
  const meta: Record<string, string> = {};
  if (m) {
    for (const line of m[1]!.split("\n")) {
      const kv = /^([a-z_]+):\s*(.*)$/i.exec(line.trim());
      if (kv) meta[kv[1]!.toLowerCase()] = kv[2]!.trim();
    }
  }
  const body = (m ? m[2]! : src).trim();
  if (!body) return null;
  const kind: SkillKind = meta.kind === "core" || meta.kind === "style" || meta.kind === "examples" ? meta.kind : "general";
  return {
    name: (meta.name || fallbackName).trim(),
    kind,
    description: meta.description ?? "",
    looks: (meta.looks ?? "")
      .split(/[,\s]+/)
      .map((l) => l.trim())
      .filter(Boolean),
    body,
  };
}

export function findSkill(name: string): Skill | undefined {
  const key = name.trim().toLowerCase().replace(/\.md$/, "");
  return allSkills().find((s) => s.name.toLowerCase() === key);
}

/** The style skill for a look, if one is written. */
export function styleSkillFor(look: string | undefined): Skill | undefined {
  if (!look) return undefined;
  return allSkills().find((s) => s.kind === "style" && s.looks.includes(look));
}

/** The skills Claude can read with read_skill: every one not already in its prompt, examples only for their own look. */
export function readableSkills(inPrompt: readonly string[], look?: string): Skill[] {
  return allSkills().filter((s) => !inPrompt.includes(s.name) && (s.kind !== "examples" || (!!look && s.looks.includes(look))));
}

/** A look's extra worked edits (examples skills), if any are written. */
export function examplesFor(look: string | undefined): Skill[] {
  return look ? allSkills().filter((s) => s.kind === "examples" && s.looks.includes(look)) : [];
}

/** A skill as it goes into a prompt or a read_skill result. */
export function skillText(s: Skill): string {
  return `<skill name="${s.name}">\n${s.body}\n</skill>`;
}
