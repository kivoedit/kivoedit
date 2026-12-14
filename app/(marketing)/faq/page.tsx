import type { Metadata } from "next";
import { EndCard } from "@/components/marketing/EndCard";
import { FAQ } from "@/components/marketing/faq";
import { Footer } from "@/components/marketing/Footer";
import { FaqList } from "@/components/marketing/Sections";
import { CaptionWords, ClipHero, Cut } from "@/components/marketing/Signature";
import { TimelineRail, type RailClip } from "@/components/marketing/TimelineRail";
import { isBillingQuestion } from "@/components/site/SiteFaq";
import { currentOffer } from "@/lib/offer";

// Cached and re-rendered every 10 minutes: questions about paying show only while someone can pay (lib/offer.ts).
export const revalidate = 600;

// The FAQ.
export const metadata: Metadata = {
  title: "FAQ",
  description: "Answers about KivoEdit: footage, editing time, chat edits, motion graphics, MCP, plans and privacy.",
  alternates: { canonical: "/faq" },
};

type Group = (typeof FAQ)[number]["group"];

/** Each topic as a clip: its title, emoji and colour on the timeline. */
const TOPICS: Record<Group, { title: string; emoji: string; color: string }> = {
  Product: { title: "Editing with Kivo", emoji: "✂️", color: "#3461d1" },
  "Connect your AI": { title: "Your own AI", emoji: "🤖", color: "#ff8a3d" },
  "Plans & billing": { title: "Plans and billing", emoji: "⭐", color: "#18a874" },
  Privacy: { title: "Privacy", emoji: "🔒", color: "#7c4dff" },
};

const slug = (g: string) => g.toLowerCase().replace(/[^a-z]+/g, "-");
const tc = (i: number, n: number) => `00:00:${String(Math.round(((i + 1) / (n + 1)) * 50)).padStart(2, "0")}`;

/** The FAQ, as an edit: one clip per topic, a cut between them, the end card. */
export default function FaqPage() {
  const offer = currentOffer();
  const shown = FAQ.filter((f) => offer.checkout || !isBillingQuestion(f));
  const groups = [...new Set(shown.map((f) => f.group))];
  const rail: RailClip[] = [...groups.map((g) => ({ id: slug(g), label: TOPICS[g].title, color: TOPICS[g].color })), { id: "end", label: "Wrap", color: "#ff1461" }];
  return (
    <>
      <ClipHero clip="Clip 01" eyebrow="Help" title="Questions, answered" sub="Footage, editing time, changes after the edit, your own AI and privacy.">
        <nav aria-label="Topics" className="mx-auto mt-8 flex max-w-[640px] flex-wrap justify-center gap-2">
          {groups.map((g) => (
            <a
              key={g}
              href={`#${slug(g)}`}
              className="inline-flex items-center gap-2 rounded-full bg-white py-2 pl-2.5 pr-4 text-[14px] font-semibold text-snow shadow-[inset_0_0_0_1px_var(--color-edge-2)] transition hover:-translate-y-0.5"
            >
              <span aria-hidden className="size-2.5 rounded-full" style={{ background: TOPICS[g].color }} />
              {TOPICS[g].emoji} {TOPICS[g].title}
            </a>
          ))}
        </nav>
      </ClipHero>
      {groups.map((g, i) => (
        <div key={g}>
          {i > 0 && <Cut time={tc(i, groups.length)} label={`Clip ${String(i + 2).padStart(2, "0")} · ${TOPICS[g].title}`} />}
          <section id={slug(g)} aria-labelledby={`${slug(g)}-h`} className="scroll-mt-28 px-5 pb-12 pt-6">
            <div className="mx-auto max-w-[780px]">
              <h2 id={`${slug(g)}-h`} className="mb-6 flex items-center gap-3 text-[clamp(26px,3vw,36px)] font-semibold tracking-[-0.03em] text-snow">
                <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[14px] text-[20px]" style={{ background: `${TOPICS[g].color}1f` }}>
                  {TOPICS[g].emoji}
                </span>
                <CaptionWords text={TOPICS[g].title} />
              </h2>
              <FaqList items={shown.filter((f) => f.group === g)} name={`faq-${slug(g)}`} />
            </div>
          </section>
        </div>
      ))}
      <EndCard offer={offer} />
      <Footer />
      <TimelineRail clips={rail} />
    </>
  );
}
