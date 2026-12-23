/**
 * Caption AI — shared types and options (safe to import from client components; no server code, no secrets).
 * Caption AI is a standalone tool: it is not connected to the AI video-editing workflow, projects or renders.
 * There is deliberately NO tone/style selector: the model reads the topic and matches its tone to it
 * (a funny topic gets funny captions, a serious one gets serious captions — see lib/caption-ai.ts).
 */

export const CAPTION_PLATFORMS = [
  { id: "auto", label: "Auto" },
  { id: "shorts", label: "YouTube Shorts" },
  { id: "reels", label: "Instagram Reels" },
  { id: "tiktok", label: "TikTok" },
  { id: "youtube", label: "YouTube" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "x", label: "X" },
] as const;
export type CaptionPlatform = (typeof CAPTION_PLATFORMS)[number]["id"];

export const CAPTION_LANGUAGES = [
  { id: "auto", label: "Auto (match my topic)" },
  { id: "english", label: "English" },
  { id: "hindi", label: "Hindi" },
  { id: "hinglish", label: "Hinglish" },
  { id: "spanish", label: "Spanish" },
  { id: "portuguese", label: "Portuguese" },
  { id: "indonesian", label: "Indonesian" },
] as const;
export type CaptionLanguage = (typeof CAPTION_LANGUAGES)[number]["id"];

export interface CaptionIdea {
  /** The ready-to-post caption. */
  text: string;
  /** Short label for the angle this caption takes, e.g. "Hook", "Story", "Question" — named by the model to fit the topic. */
  angle: string;
}

export interface CaptionAiResult {
  /** One line naming the tone/audience the model matched to the topic, shown so the user sees it adapted. */
  matchedTo: string;
  captions: CaptionIdea[];
  /** Title / topic ideas to post about next, or to title this post. */
  titles: string[];
  hashtags: string[];
}

export interface CaptionAiResponse extends CaptionAiResult {
  /** Generations left this month on the user's plan; null for admin (unlimited). */
  remaining: number | null;
}
