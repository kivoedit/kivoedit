import type { Metadata } from "next";
import { Home } from "@/components/app/Home";
import { CAPTION_STYLE_IDS, VIBES, type CaptionStyleId, type Vibe } from "@/engine/types";
import { FORMATS } from "@/lib/formats";
import { requireSession } from "@/lib/page-auth";
import { projectCards } from "@/lib/projects";
import { quota } from "@/lib/usage";

export const metadata: Metadata = { title: "Home" };

export default async function AppHome({ searchParams }: { searchParams: Promise<{ prompt?: string; style?: string; link?: string; caption?: string; mode?: string; format?: string }> }) {
  const sp = await searchParams;
  const session = await requireSession("/app");
  const [q, recent] = await Promise.all([quota(session.user.id), projectCards(session.user.id, 10)]);
  const style = (VIBES as readonly string[]).includes(sp.style ?? "") ? (sp.style as Vibe) : "auto";
  const caption = (CAPTION_STYLE_IDS as readonly string[]).includes(sp.caption ?? "") ? (sp.caption as CaptionStyleId) : undefined;
  return (
    <Home
      name={session.user.name || ""}
      plan={{ name: q.plan.name, maxVariations: q.plan.maxVariations, maxFootageMinutes: q.plan.maxFootageMinutes, maxClips: q.plan.maxClips, remaining: q.remaining, directedLeft: q.directed.remaining, noPlan: q.plan.id === "free" }}
      appEditor={q.plan.appEditor}
      initial={{ prompt: sp.prompt?.slice(0, 1000), style, link: sp.link?.slice(0, 2000), caption, mode: sp.mode === "enhance" ? "enhance" : "edit", format: FORMATS.some((f) => f.id === sp.format) ? sp.format : undefined }}
      recent={recent}
    />
  );
}
