/**
 * Editing skills: one manifest per thing the KivoEdit engine can do (not to be confused with lib/skills.ts, the
 * SKILL.md files handed to AI agents). The registry is the single list the docs, the capability check
 * (`npm run skills:check`) and the MCP "what can you do" answer are built from.
 */
export const SKILL_CATEGORIES = {
  cutting: "Intelligent cutting",
  captions: "Captions and subtitles",
  motion: "Motion graphics",
  audio: "Audio editing",
  visual: "Visual enhancement",
  shortform: "Short-form intelligence",
  export: "Export and quality control",
} as const;
export type SkillCategory = keyof typeof SKILL_CATEGORIES;

/** live = runs in every edit today. planned = researched and specified, not built yet (never advertised). */
export type SkillStatus = "live" | "planned";

/**
 * Where the footage goes while the skill runs.
 * local  = FFmpeg on our own worker, nothing leaves the server
 * model  = sent to an AI provider we have a contract with (audio or low-res proxy only)
 * blocked = would need third-party code or a service we have not cleared; kept out until reviewed
 */
export type SecurityClass = "local" | "model" | "blocked";

export interface SkillSource {
  /** GitHub owner/name that was studied. */
  repo: string;
  /** Its licence as published on the day of review. */
  license: string;
  /** What was taken: always an idea or a technique. No source code from these repositories is in KivoEdit. */
  took: string;
}

export interface SkillManifest {
  /** Stable id: "<category>.<name>". */
  id: string;
  name: string;
  description: string;
  category: SkillCategory;
  /** Version of this skill's behaviour; bump when output changes. */
  version: string;
  status: SkillStatus;
  /** Where it lives: "engine/file.ts#export". Checked by the validation run. */
  entry: string[];
  sources: SkillSource[];
  /** Licence of the implementation that ships. */
  license: string;
  dependencies: {
    /** FFmpeg filters and encoders it needs (checked against the installed build). */
    filters?: string[];
    encoders?: string[];
    /** Outside services; the skill degrades as described in `compatibility` when one is missing. */
    services?: Array<"groq-whisper" | "gemini-vision" | "groq-vision" | "planner-llm" | "elevenlabs" | "pexels" | "pixabay">;
    assets?: string[];
  };
  input: string;
  output: string;
  /** The options that steer it (EditOptions field or instruction) and what they do. */
  config: Record<string, string>;
  compatibility: string;
  security: { class: SecurityClass; notes: string };
  /** Test ids in scripts/skills-check.ts that prove it works. */
  tests: string[];
}
