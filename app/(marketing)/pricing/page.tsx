import type { Metadata } from "next";
import { PageHero } from "@/components/marketing/Landing";
import { TrialCard } from "@/components/marketing/LandingSections";
import { PricingTable } from "@/components/marketing/PricingTable";
import { Footer } from "@/components/marketing/Footer";
import { FaqList } from "@/components/marketing/Sections";
import { TrustedBy } from "@/components/marketing/TrustedBy";
import { getSession } from "@/lib/api";
import { orderedPlans } from "@/lib/plans";
import { BetaIncluded, PLAN_ROWS as ROWS } from "@/components/site/PlanCompare";
import { faqItems } from "@/components/site/SiteFaq";
import { PricingBeta } from "@/components/site/SitePricing";
import { currentOffer } from "@/lib/offer";

/** Questions under the beta card while nobody can pay. */
const BETA_QUESTIONS = ["What counts as a video?", "How long does an edit take?", "Who owns my videos?", "How long do you keep my clips?"];

export const metadata: Metadata = { title: "Pricing", description: "Simple plans counted in finished videos. No credits, no surprise charges, cancel anytime." };

export default async function PricingPage() {
  const signedIn = Boolean(await getSession().catch(() => null));
  const plans = orderedPlans().filter((p) => p.usd.monthly > 0);
  const offer = currentOffer();
  return (
    <>
      <div className="relative isolate overflow-hidden">
        <div className="mx-auto max-w-6xl px-5 pb-28 pt-16 sm:px-6 sm:pt-24">
          <PageHero
            eyebrow="Pricing"
            title={
              offer.checkout ? (
                <>
                  Count videos, <span className="accent">not credits.</span>
                </>
              ) : (
                <>
                  Free while we&rsquo;re <span className="accent">in beta.</span>
                </>
              )
            }
            sub={offer.checkout ? "Every plan is a number of finished videos. Failed edits never count, and you can cancel in one click." : "Paid plans and the $1 trial open after the beta. Until then, there's nothing to pay."}
          />
          {offer.checkout ? (
            <>
          <div className="mt-14">
            <TrialCard signedIn={signedIn} />
          </div>
          <TrustedBy className="mt-10 justify-center" />
          <p className="mt-20 text-center text-[clamp(22px,2.2vw,28px)] font-semibold tracking-[-0.03em] text-snow">Or pick a monthly plan</p>
          <div className="mt-6">
            <PricingTable compareLink={false} />
          </div>
          <div data-reveal className="card mt-24 overflow-x-auto rounded-[20px]">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-edge">
                  <th className="eyebrow p-5 font-semibold text-faint">Compare plans</th>
                  {plans.map((p) => (
                    <th key={p.id} className="p-5 text-[19px] font-semibold tracking-[-0.02em] text-snow">
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((r) => (
                  <tr key={r.label} className="border-b border-edge transition-colors last:border-0 hover:bg-white/[0.02]">
                    <td className="p-5 text-fog">{r.label}</td>
                    {plans.map((p) => (
                      <td key={p.id} className="p-5 text-snow/85">
                        {r.get(p)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mx-auto mt-24 max-w-3xl">
            <h2 className="mb-8 text-center text-[clamp(32px,4.2vw,52px)] font-medium tracking-[-0.035em] text-snow">
              Billing <span className="accent">questions.</span>
            </h2>
            <FaqList groups={["Plans & billing"]} />
          </div>
            </>
          ) : (
            <>
              <PricingBeta inviteOnly={offer.inviteOnly} />
              <BetaIncluded />
              <div className="mx-auto mt-24 max-w-3xl">
                <h2 className="mb-8 text-center text-[clamp(32px,4.2vw,52px)] font-medium tracking-[-0.035em] text-snow">
                  Good <span className="accent">to know.</span>
                </h2>
                <FaqList items={faqItems(BETA_QUESTIONS)} />
              </div>
            </>
          )}
        </div>
      </div>
      <Footer />
    </>
  );
}
