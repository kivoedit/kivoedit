import type { Metadata } from "next";
import { FAQ } from "@/components/marketing/faq";
import { PageHero } from "@/components/marketing/Landing";
import { FaqList } from "@/components/marketing/Sections";
import { Footer } from "@/components/marketing/Footer";
import { isBillingQuestion } from "@/components/site/SiteFaq";
import { currentOffer } from "@/lib/offer";

// Re-rendered every 10 minutes: questions about paying show only while someone can pay (lib/offer.ts).
export const revalidate = 600;

export const metadata: Metadata = { title: "FAQ", description: "Answers about KivoEdit: footage, editing time, chat edits, motion graphics, MCP, plans and privacy." };

export default function FaqPage() {
  const offer = currentOffer();
  const shown = FAQ.filter((f) => offer.checkout || !isBillingQuestion(f));
  const groups = [...new Set(shown.map((f) => f.group))];
  return (
    <>
      <div className="relative isolate overflow-hidden">
        <div className="mx-auto max-w-3xl px-5 pb-24 pt-16 sm:px-6 sm:pt-24">
          <PageHero
            eyebrow="Help"
            title={
              <>
                Questions, <span className="accent">answered.</span>
              </>
            }
            sub="Footage, editing time, chat edits, your AI, plans and privacy."
          />
          {groups.map((g) => (
            <section key={g} data-reveal className="mt-16">
              <h2 className="eyebrow mb-3 flex items-center gap-2 text-fog">
                <span aria-hidden className="size-1.5 rounded-full bg-snow" />
                {g}
              </h2>
              <FaqList items={shown.filter((f) => f.group === g)} />
            </section>
          ))}
        </div>
      </div>
      <Footer />
    </>
  );
}
