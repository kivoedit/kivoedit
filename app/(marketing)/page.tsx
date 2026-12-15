import Link from "next/link";
import { IconArrowRight } from "@/components/icons";
import { Footer } from "@/components/marketing/Footer";
import { Head, Hero } from "@/components/marketing/Landing";
import { Showcase, Steps, TrialCard } from "@/components/marketing/LandingSections";
import { legal } from "@/components/marketing/Legal";
import { PricingTable } from "@/components/marketing/PricingTable";
import { ReviewWall } from "@/components/marketing/Reviews";
import { FaqTop } from "@/components/marketing/Sections";
import { TrustedBy } from "@/components/marketing/TrustedBy";
import { getSession } from "@/lib/api";
import { TRIAL_CTA, TRIAL_HREF } from "@/lib/plans";

/**
 * Landing, in the order the founder set: hero (start for $1 / see it in action) → reviews → videos edited by KivoEdit →
 * how it works in 3 steps → plans (the $1 trial first, then the monthly plans) → FAQ → footer. Reviews and numbers only
 * ever show real data.
 */
export default async function HomePage() {
  const signedIn = Boolean(await getSession().catch(() => null));
  const start = signedIn ? "/app" : TRIAL_HREF;
  return (
    <>
      <Hero signedIn={signedIn} />
      <ReviewWall />
      <Showcase />
      <Steps signedIn={signedIn} />
      <section id="pricing" aria-labelledby="pricing-h" className="scroll-mt-28 border-t border-edge bg-surface px-5 py-24 sm:py-28">
        <div className="mx-auto max-w-[1180px]">
          <Head id="pricing-h" title="Simple plans that count videos" sub="Every plan counts finished videos. Failed edits never count, and you can cancel in one click." />
          <TrialCard signedIn={signedIn} />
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
                  <p className="text-[16px] font-semibold text-snow">Ready to make your first video?</p>
                  <p className="mt-0.5 text-[14px] text-faint">
                    Stop editing by hand. Something else?{" "}
                    <a href={`mailto:${legal().email}`} className="underline decoration-edge-2 underline-offset-4 hover:text-snow">
                      Write to us
                    </a>
                    .
                  </p>
                </div>
                <Link href={start} className="btn btn-primary btn-sm w-full sm:w-auto">
                  {signedIn ? "Make my first video" : TRIAL_CTA} <IconArrowRight className="size-4" />
                </Link>
              </div>
            }
          />
        </div>
      </section>
      <Footer />
    </>
  );
}
