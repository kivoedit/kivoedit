import Link from "next/link";
import { IconArrowRight } from "@/components/icons";
import { Footer } from "@/components/marketing/Footer";
import { Head, Hero } from "@/components/marketing/Landing";
import { Crew, FinalCta, Showcase, Steps, TrialCard } from "@/components/marketing/LandingSections";
import { legal } from "@/components/marketing/Legal";
import { PricingTable } from "@/components/marketing/PricingTable";
import { ReviewWall } from "@/components/marketing/Reviews";
import { FaqTop } from "@/components/marketing/Sections";
import { TrustedBy } from "@/components/marketing/TrustedBy";
import { TRIAL_CTA, TRIAL_HREF } from "@/lib/plans";

/**
 * Landing: hero (the prompt box, the crew on its timeline) → reviews → meet the crew → posts made with the tools →
 * how it works in 3 steps → plans (the $1 trial first, then the monthly plans) → FAQ → footer. Same original layout; only the plan changed: all AI tools, not the video editor. Reviews and numbers only
 * ever show real data. One cached page for everyone (app/(marketing)/layout.tsx): no per-visitor work on the server.
 */
export default function HomePage() {
  return (
    <>
      <Hero />
      <ReviewWall />
      <Crew />
      <Showcase />
      <Steps />
      <section id="pricing" aria-labelledby="pricing-h" className="scroll-mt-28 border-t border-edge bg-surface px-5 py-24 sm:py-28">
        <div className="mx-auto max-w-[1180px]">
          <Head id="pricing-h" title="Simple plans, every tool included" sub="Creator and Pro include every tool. Generations are shared across the tools, and you can cancel in one click." />
          <TrialCard />
          <TrustedBy className="mt-10 justify-center" />
          <p className="mt-20 text-center text-[clamp(22px,2.2vw,28px)] font-semibold tracking-[-0.03em] text-snow">Or pick a monthly plan</p>
          <div className="mt-6">
            <PricingTable />
          </div>
        </div>
      </section>
      <section id="faq" aria-labelledby="faq-h" className="scroll-mt-28 px-5 py-24 sm:py-28">
        <div className="mx-auto max-w-[760px]">
          <Head id="faq-h" title="Got questions? We've got answers." className="mb-10 sm:mb-12" />
          <FaqTop
            footer={
              <div className="flex flex-col items-start justify-between gap-4 rounded-[16px] border border-edge bg-white px-5 py-5 sm:flex-row sm:items-center sm:px-6">
                <div>
                  <p className="text-[16px] font-semibold text-snow">Ready to make your first post?</p>
                  <p className="mt-0.5 text-[14px] text-faint">
                    Start with an idea. Something else?{" "}
                    <a href={`mailto:${legal().email}`} className="underline decoration-edge-2 underline-offset-4 hover:text-snow">
                      Write to us
                    </a>
                    .
                  </p>
                </div>
                <Link href={TRIAL_HREF} className="if-out btn btn-primary btn-sm w-full sm:w-auto">
                  {TRIAL_CTA} <IconArrowRight className="size-4" />
                </Link>
                <Link href="/app" className="if-in btn btn-primary btn-sm w-full sm:w-auto">
                  Open the tools <IconArrowRight className="size-4" />
                </Link>
              </div>
            }
          />
        </div>
      </section>
      <FinalCta />
      <Footer />
    </>
  );
}
