import type { Metadata } from "next";
import { FAQ } from "@/components/marketing/faq";
import { SectionHead } from "@/components/site/SectionHead";
import { ClosingCta, FaqItems, isBillingQuestion } from "@/components/site/SiteFaq";
import { currentOffer } from "@/lib/offer";

// Cached and re-rendered every 10 minutes: questions about paying show only while someone can pay (lib/offer.ts).
export const revalidate = 600;

// The new site's FAQ, previewed by founders (proxy.ts sends them here from /faq).
export const metadata: Metadata = {
  title: "FAQ",
  description: "Answers about KivoEdit: footage, editing time, chat edits, motion graphics, MCP, plans and privacy.",
  alternates: { canonical: "/faq" },
  robots: { index: false, follow: false },
};

const GROUP_TITLES: Record<(typeof FAQ)[number]["group"], string> = {
  Product: "Editing with Kivo",
  "Connect your AI": "Your own AI",
  "Plans & billing": "Plans and billing",
  Privacy: "Privacy",
};

export default function FaqV3() {
  const offer = currentOffer();
  const shown = FAQ.filter((f) => offer.checkout || !isBillingQuestion(f));
  const groups = [...new Set(shown.map((f) => f.group))];
  return (
    <>
      <div className="px-5 pb-16 pt-12 sm:pb-24 sm:pt-16">
        <SectionHead as="h1" eyebrow="💬 Help" title="Questions, answered" sub="Footage, editing time, changes after the edit, your own AI and privacy." />
        <nav aria-label="Topics" className="mx-auto mt-8 flex max-w-[780px] flex-wrap justify-center gap-2">
          {groups.map((g) => (
            <a key={g} href={`#${g.toLowerCase().replace(/[^a-z]+/g, "-")}`} className="pill pill-white pill-sm">
              {GROUP_TITLES[g]}
            </a>
          ))}
        </nav>
        <div className="mx-auto mt-12 max-w-[780px] space-y-14">
          {groups.map((g) => {
            const id = g.toLowerCase().replace(/[^a-z]+/g, "-");
            return (
              <section key={g} id={id} aria-labelledby={`${id}-h`} className="scroll-mt-24">
                <h2 id={`${id}-h`} className="mb-4 px-1 font-display text-[clamp(24px,3vw,30px)] font-extrabold tracking-[-0.03em] text-ink">
                  {GROUP_TITLES[g]}
                </h2>
                <FaqItems items={shown.filter((f) => f.group === g)} />
              </section>
            );
          })}
        </div>
      </div>
      <ClosingCta offer={offer} />
    </>
  );
}
