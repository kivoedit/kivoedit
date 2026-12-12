import { BUDDY_IDS, buddyFor, STYLE_BUDDIES, type BuddyId } from "@/components/brand/buddy-art";
import { FORMATS, type Format } from "./formats";

/**
 * The designed styles: each a look (engine/design.ts) with its own editing skills for the director
 * (engine/editor-skills/<look>.md and <look>-examples.md), a template card (lib/formats.ts) and a knitted friend
 * (components/brand/buddy-art.ts). One list, in the friends' order, for the app's picker, the site and the progress
 * screen. A style shows once its card exists.
 */
export interface ProStyle {
  buddy: BuddyId;
  /** Its template card: id, name, line and brief. */
  f: Format;
}

export const PRO_STYLES: ProStyle[] = BUDDY_IDS.flatMap((buddy): ProStyle[] => {
  if (buddy === "auto") return [];
  const f = FORMATS.find((x) => x.design === STYLE_BUDDIES[buddy].style && x.mode === "edit" && x.category);
  return f ? [{ buddy, f }] : [];
});

/** The knitted friend for a template card: the style's own, Kivo for "AI decides", or null for a plain template. */
export function buddyOfFormat(f: Pick<Format, "id" | "design"> | null | undefined): BuddyId | null {
  if (!f) return null;
  return f.id === "auto" ? "auto" : buddyFor(f.design);
}
