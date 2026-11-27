import showcase from "@/lib/showcase.json";

/** Real footage for the site: free-license Pexels clips edited by the KivoEdit engine (scripts/build-showcase.ts). */
export interface ShowcaseClip {
  id: string;
  label: string;
  scene: string | null;
  src: string;
  poster: string;
  shots: number;
  credits: Array<{ author: string; page: string }>;
}

// Plain data (no "use client"), so server components can read it too.
export const SHOWCASE = showcase as ShowcaseClip[];
export const clipFor = (scene: string) => SHOWCASE.find((c) => c.scene === scene) ?? null;
export const clipById = (id: string) => SHOWCASE.find((c) => c.id === id) ?? null;
