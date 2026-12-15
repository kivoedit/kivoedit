import type { Metadata } from "next";
import { PageHero } from "@/components/marketing/Landing";
import { TrialCard } from "@/components/marketing/LandingSections";
import { PricingTable } from "@/components/marketing/PricingTable";
import { Footer } from "@/components/marketing/Footer";
import { FaqList } from "@/components/marketing/Sections";
import { TrustedBy } from "@/components/marketing/TrustedBy";
import { orderedPlans } from "@/lib/plans";
import { PLAN_ROWS as ROWS } from "@/components/site/PlanCompare";
import { cx } from "@/components/ui";

export const metadata: Metadata = { title: "Pricing", description: "Simple plans counted in finished videos. No credits, no surprise charges, cancel anytime." };

/** The recommended plan, tinted in the comparison so the eye lands on it (same as the cards' "Recommended"). */
const PICK = "creator";

export default function PricingPage() {
  const plans = orderedPlans().filter((p) => p.usd.monthly > 0);
  return (
    <>
      <div className="relative isolate overflow-hidden">
        <div className="mx-auto max-w-6xl px-5 pb-28 pt-16 sm:px-6 sm:pt-24">
          <PageHero
            eyebrow="Pricing"
            title={
              <>
                Count videos, <span className="accent">not credits.</span>
              </>
            }
            sub="Every plan is a number of finished videos. Failed edits never count, and you can cancel in one click."
          />
          <div className="mt-14">
            <TrialCard />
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
                    <th key={p.id} scope="col" className={cx("p-5 text-[19px] font-semibold tracking-[-0.02em] text-snow", p.id === PICK && "bg-surface")}>
                      {p.name}
                      {p.id === PICK && <span className="ml-2 rounded-full bg-deep px-2 py-0.5 align-middle text-[11px] font-semibold tracking-normal text-white">Recommended</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((r) => (
                  <tr key={r.label} className="border-b border-edge transition-colors last:border-0 hover:bg-surface/70">
                    <th scope="row" className="p-5 font-normal text-fog">
                      {r.label}
                    </th>
                    {plans.map((p) => (
                      <td key={p.id} className={cx("whitespace-nowrap p-5 text-snow/85 tabular-nums", p.id === PICK && "bg-surface/60 font-medium text-snow")}>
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
        </div>
      </div>
      <Footer />
    </>
  );
}
