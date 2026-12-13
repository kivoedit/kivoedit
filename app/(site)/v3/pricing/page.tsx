import type { Metadata } from "next";
import { BetaIncluded, PlanCompare } from "@/components/site/PlanCompare";
import { SectionHead } from "@/components/site/SectionHead";
import { ClosingCta, FaqItems, faqItems, isBillingQuestion } from "@/components/site/SiteFaq";
import { PricingBeta, PricingPlans } from "@/components/site/SitePricing";
import { FAQ } from "@/components/marketing/faq";
import { currentOffer } from "@/lib/offer";

// Cached and re-rendered every 10 minutes, so what's for sale follows the server's settings (lib/offer.ts).
export const revalidate = 600;

// The new site's pricing page, previewed by founders (proxy.ts sends them here from /pricing).
export const metadata: Metadata = {
  title: "Pricing",
  description: "Simple plans counted in finished videos. No credits, no surprise charges, cancel anytime.",
  alternates: { canonical: "/pricing" },
  robots: { index: false, follow: false },
};

/** Questions under the plans: about paying while someone can pay, otherwise about what a video is and who owns it. */
const BETA_QUESTIONS = ["What counts as a video?", "How long does an edit take?", "Who owns my videos?", "How long do you keep my clips?"];

export default function PricingV3() {
  const offer = currentOffer();
  const questions = offer.checkout ? FAQ.filter(isBillingQuestion) : faqItems(BETA_QUESTIONS);
  return (
    <>
      <div className="px-5 pt-12 sm:pt-16">
        <SectionHead
          as="h1"
          eyebrow="⭐ Pricing"
          title={offer.checkout ? "Count videos, not credits" : "Free while we're in beta"}
          sub={offer.checkout ? "Every plan is a number of finished videos. Failed edits never count, and you can cancel in one click." : undefined}
        />
      </div>
      {offer.checkout ? (
        <>
          <PricingPlans />
          <PlanCompare />
        </>
      ) : (
        <>
          <PricingBeta inviteOnly={offer.inviteOnly} />
          <BetaIncluded />
        </>
      )}
      <section aria-labelledby="pricing-faq-h" className="px-5 py-16 sm:py-24">
        <div className="mx-auto max-w-[780px]">
          <h2 id="pricing-faq-h" className="text-center font-display text-[clamp(28px,3.6vw,40px)] font-extrabold tracking-[-0.035em] text-ink">
            {offer.checkout ? "Billing questions" : "Good to know"}
          </h2>
          <div className="mt-8">
            <FaqItems items={questions} name="pricing-faq" />
          </div>
        </div>
      </section>
      <ClosingCta offer={offer} />
    </>
  );
}
