import type { Metadata } from "next";
import { FAQ } from "@/components/marketing/faq";
import { PageHero, TopLight } from "@/components/marketing/Landing";
import { FaqList } from "@/components/marketing/Sections";
import { Footer } from "@/components/marketing/Footer";

export const metadata: Metadata = { title: "FAQ", description: "Answers about KivoEdit: footage, editing time, chat edits, motion graphics, MCP, plans and privacy." };

export default function FaqPage() {
  const groups = [...new Set(FAQ.map((f) => f.group))];
  return (
    <>
      <div className="relative isolate overflow-hidden">
        <TopLight />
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
              <FaqList groups={[g]} />
            </section>
          ))}
        </div>
      </div>
      <Footer />
    </>
  );
}
