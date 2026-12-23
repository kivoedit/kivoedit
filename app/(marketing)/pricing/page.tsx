import type { Metadata } from "next";
import { Kivo } from "@/components/brand/Kivo";
import { Stitched } from "@/components/brand/Stitch";
import { IconArrowRight, IconCheck, IconMail } from "@/components/icons";
import { Footer } from "@/components/marketing/Footer";
import { TrialCard } from "@/components/marketing/LandingSections";
import { legal } from "@/components/marketing/Legal";
import { PricingTable } from "@/components/marketing/PricingTable";
import { FaqList } from "@/components/marketing/Sections";
import { TrustedBy } from "@/components/marketing/TrustedBy";
import { CrewCta, SectionHead, SiteHero } from "@/components/site/PageKit";
import { CompareTable } from "@/components/site/PlanCompare";
import { PLANS, TRIAL } from "@/lib/plans";

export const metadata: Metadata = { title: "Pricing", description: "Simple plans counted in finished videos. No credits, no surprise charges, cancel anytime." };

/**
 * Pricing: the hero, the $1 trial as the offer (it overlaps the hero panel), the monthly plans with the Monthly /
 * Yearly switch, the full comparison (Creator outlined), billing questions beside a "still deciding?" note from Kivo,
 * then the crew's call to action. Every number comes from lib/plans.ts.
 */
export default function PricingPage() {
  const trialPlan = PLANS[TRIAL.plan];
  const email = legal().email;
  return (
    <div className="overflow-x-clip">
      <SiteHero
        id="pricing-h"
        eyebrow="Pricing"
        inner="pb-36 sm:pb-44"
        title={
          <>
            Count videos, <Stitched delay={650}>not credits.</Stitched>
          </>
        }
        sub="Every plan is a number of finished videos. Failed edits never count, and you can cancel in one click."
        art={
          <>
            <span aria-hidden className="price-hero-kivo price-hero-kivo-l max-md:hidden">
              <Kivo character="snip" size={96} prop still nap={false} />
            </span>
            <span aria-hidden className="price-hero-kivo price-hero-kivo-r max-md:hidden">
              <Kivo size={128} mood="wave" eager nap={false} />
            </span>
          </>
        }
      >
        <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[14.5px] text-fog">
          {[`$${TRIAL.price} to try ${trialPlan.name} for ${TRIAL.days} days`, "No free plan, no credits", "Cancel in one click"].map((t) => (
            <li key={t} className="inline-flex items-center gap-1.5">
              <IconCheck className="size-4 text-volt" />
              {t}
            </li>
          ))}
        </ul>
      </SiteHero>

      <div className="relative z-10 -mt-24 px-5 sm:-mt-28 sm:px-6">
        <TrialCard />
        <TrustedBy className="mt-10 justify-center" />
      </div>

      <section aria-labelledby="plans-h" className="px-5 pt-24 sm:px-6 sm:pt-28">
        <SectionHead
          id="plans-h"
          eyebrow="Monthly plans"
          title="Or pick a plan that fits"
          sub={`After the trial, ${trialPlan.name} carries on at $${trialPlan.usd.monthly} a month unless you cancel. Or choose any plan now.`}
          className="mb-10"
        />
        <PricingTable compareLink={false} />
      </section>

      <section id="compare" aria-labelledby="compare-h" className="px-3 pt-28 sm:px-6">
        <SectionHead id="compare-h" eyebrow="Compare" title="Every limit, spelled out" sub="No small print: what each plan includes, side by side." className="mb-10 px-2" />
        <div data-reveal className="mx-auto max-w-[1100px]">
          <CompareTable pick="creator" />
        </div>
      </section>

      <section aria-labelledby="billing-h" className="px-5 pb-28 pt-28 sm:px-6">
        <div className="mx-auto grid max-w-[1100px] grid-cols-1 gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <SectionHead left id="billing-h" eyebrow="Billing" title="Questions before you pay" sub="How the trial, the plans and cancelling work, in plain words." />
            <div data-reveal className="site-note mt-8">
              <Kivo size={72} mood="think" still nap={false} />
              <div className="min-w-0">
                <p className="font-display text-[19px] font-bold tracking-[-0.03em] text-snow">Still deciding?</p>
                <p className="mt-1 text-[14.5px] leading-snug text-fog">Ask us about the trial, plans or billing, or anything else.</p>
                <a href={`mailto:${email}`} className="mt-3 inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold text-volt underline decoration-volt/30 underline-offset-4 transition hover:decoration-volt">
                  <IconMail className="size-4" /> Write to us <IconArrowRight className="size-4" />
                </a>
              </div>
            </div>
          </div>
          <FaqList groups={["Plans & billing"]} name="billing" />
        </div>
      </section>

      <CrewCta
        title={`Your first edit is $${TRIAL.price} away`}
        sub={`${TRIAL.days} days of ${trialPlan.name} with ${TRIAL.videos === 1 ? "a video" : `${TRIAL.videos} videos`} to make. Cancel in one click before it renews.`}
        mood="cheer"
        say="Bring your clips. I'll bring the crew."
        secondary={null}
      />
      <div className="h-16 sm:h-20" />
      <Footer />
    </div>
  );
}
