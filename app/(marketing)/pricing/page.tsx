import type { Metadata } from "next";
import { EndCard } from "@/components/marketing/EndCard";
import { FAQ } from "@/components/marketing/faq";
import { Footer } from "@/components/marketing/Footer";
import { TrialCard } from "@/components/marketing/LandingSections";
import { PricingTable } from "@/components/marketing/PricingTable";
import { FaqList } from "@/components/marketing/Sections";
import { ClipHero, CaptionWords, Cut } from "@/components/marketing/Signature";
import { TimelineRail, type RailClip } from "@/components/marketing/TimelineRail";
import { TrustedBy } from "@/components/marketing/TrustedBy";
import { BetaIncluded, PlanCompare } from "@/components/site/PlanCompare";
import { faqItems, isBillingQuestion } from "@/components/site/SiteFaq";
import { PricingBeta } from "@/components/site/SitePricing";
import { getSession } from "@/lib/api";
import { currentOffer } from "@/lib/offer";

// The pricing page.
export const metadata: Metadata = {
  title: "Pricing",
  description: "Simple plans counted in finished videos. No credits, no surprise charges, cancel anytime.",
  alternates: { canonical: "/pricing" },
};

/** Questions under the plans while nobody can pay: what a video is and who owns it. */
const BETA_QUESTIONS = ["What counts as a video?", "How long does an edit take?", "Who owns my videos?", "How long do you keep my clips?"];

const RAIL: RailClip[] = [
  { id: "plans", label: "Plans", color: "#18a874" },
  { id: "compare", label: "Compare", color: "#3461d1" },
  { id: "questions", label: "Questions", color: "#5b6b9a" },
  { id: "end", label: "Wrap", color: "#ff1461" },
];

/**
 * Pricing, as a short edit: the framed intro, the plans (the $1 trial first and the monthly plans once checkout is on;
 * the free beta card until then), every limit side by side, the questions about paying, the end card. What's for sale
 * follows the server's settings (lib/offer.ts).
 */
export default async function PricingPage() {
  const signedIn = Boolean(await getSession().catch(() => null));
  const offer = currentOffer();
  const questions = offer.checkout ? FAQ.filter(isBillingQuestion) : faqItems(BETA_QUESTIONS);
  return (
    <>
      <ClipHero
        clip="Clip 01"
        eyebrow="Pricing"
        title={offer.checkout ? "Count videos, not credits" : "Free while we're in beta"}
        sub={
          offer.checkout
            ? "Every plan is a number of finished videos. Failed edits never count, and you can cancel in one click."
            : "Paid plans and the $1 trial open after the beta. Until then, there's nothing to pay."
        }
      />
      <section id="plans" aria-label="Plans" className="scroll-mt-28 px-5 pb-16">
        <div className="mx-auto max-w-[1180px]">
          {offer.checkout ? (
            <>
              <TrialCard signedIn={signedIn} />
              <TrustedBy className="mt-10 justify-center" />
              <p className="mt-20 text-center text-[clamp(22px,2.2vw,28px)] font-semibold tracking-[-0.03em] text-snow">Or pick a monthly plan</p>
              <div className="mt-6">
                <PricingTable compareLink={false} />
              </div>
            </>
          ) : (
            <PricingBeta inviteOnly={offer.inviteOnly} />
          )}
        </div>
      </section>
      <Cut time="00:00:20" label={offer.checkout ? "Clip 02 · Every limit" : "Clip 02 · What you get"} />
      <div id="compare" className="scroll-mt-28 pb-16">
        {offer.checkout ? <PlanCompare /> : <BetaIncluded />}
      </div>
      <Cut time="00:00:40" label="Clip 03 · Questions" />
      <section id="questions" aria-labelledby="questions-h" className="scroll-mt-28 px-5 pb-20 pt-6">
        <div className="mx-auto max-w-[780px]">
          <h2 id="questions-h" className="mb-8 text-center text-[clamp(30px,3.6vw,44px)] font-semibold tracking-[-0.035em] text-snow">
            <CaptionWords text={offer.checkout ? "Billing questions" : "Good to know"} />
          </h2>
          <FaqList items={questions} name="pricing-faq" />
        </div>
      </section>
      <EndCard offer={offer} />
      <Footer />
      <TimelineRail clips={RAIL} />
    </>
  );
}
