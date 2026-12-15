import type { Metadata } from "next";
import { Stitched } from "@/components/brand/Stitch";
import { Footer } from "@/components/marketing/Footer";
import { FAQ } from "@/components/marketing/faq";
import { legal } from "@/components/marketing/Legal";
import { FaqBrowser, type FaqGroup } from "@/components/site/FaqBrowser";
import { CrewCta, SiteHero } from "@/components/site/PageKit";

export const metadata: Metadata = { title: "FAQ", description: "Answers about KivoEdit: footage, editing time, chat edits, motion graphics, MCP, plans and privacy." };

/** Each group's line under its title. */
const BLURB: Record<string, string> = {
  Product: "Footage, editing time, changes, captions and motion graphics.",
  "Connect your AI": "Edit from Claude, Codex, Cursor or ChatGPT over MCP.",
  "Plans & billing": "The trial, the plans, what counts as a video, cancelling.",
  Privacy: "Who owns your videos and how long your clips are kept.",
};

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);

/**
 * FAQ: the hero, then the whole FAQ (components/site/FaqBrowser.tsx): a search, groups with jump links, and a "still
 * stuck?" card. The answers are computed here on the server (components/marketing/faq.ts reads the engine's lists), so
 * the browser only gets the text.
 */
export default function FaqPage() {
  const names = [...new Set(FAQ.map((f) => f.group))];
  const groups: FaqGroup[] = names.map((g) => ({
    id: slug(g),
    title: g,
    blurb: BLURB[g] ?? "",
    items: FAQ.filter((f) => f.group === g).map((f) => ({ id: slug(f.q), q: f.q, a: f.a })),
  }));
  return (
    <div className="overflow-x-clip">
      <SiteHero
        id="faq-h"
        eyebrow="Help"
        inner="pb-24 sm:pb-28"
        title={
          <>
            Questions, <Stitched delay={650}>answered.</Stitched>
          </>
        }
        sub="Footage, editing time, chat edits, your own AI, plans and privacy, in plain words."
      />
      <div className="relative z-10 -mt-9 px-5 sm:px-6">
        <FaqBrowser groups={groups} email={legal().email} />
      </div>
      <div className="pt-28">
        <CrewCta title="Questions answered? Let's make something." sub="Drop your clips and get a finished video you can change by chatting." who="snip" mood="snip" say="I'll cut the ums. All of them." />
      </div>
      <div className="h-16 sm:h-20" />
      <Footer />
    </div>
  );
}
