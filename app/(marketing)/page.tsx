import Link from "next/link";
import { IconArrowRight } from "@/components/icons";
import { Footer } from "@/components/marketing/Footer";
import { Head, Hero } from "@/components/marketing/Landing";
import { Showcase, Steps, TrialCard } from "@/components/marketing/LandingSections";
import { legal } from "@/components/marketing/Legal";
import { PricingTable } from "@/components/marketing/PricingTable";
import { ReviewWall } from "@/components/marketing/Reviews";
import { FaqTop } from "@/components/marketing/Sections";
import { Cut } from "@/components/marketing/Signature";
import { TimelineRail, type RailClip } from "@/components/marketing/TimelineRail";
import { TrustedBy } from "@/components/marketing/TrustedBy";
import { PricingBeta } from "@/components/site/SitePricing";
import { WorksWith } from "@/components/site/WorksWith";
import { getSession } from "@/lib/api";
import { currentOffer } from "@/lib/offer";

/** The page's sections as clips on the signature timeline, in their colours. */
const RAIL: RailClip[] = [
  { id: "hero", label: "Intro", color: "#3461d1" },
  { id: "reviews", label: "Reviews", color: "#f5b400" },
  { id: "videos", label: "Styles", color: "#ff1461" },
  { id: "how", label: "How", color: "#7c4dff" },
  { id: "works-with", label: "Your AI", color: "#ff8a3d" },
  { id: "pricing", label: "Pricing", color: "#18a874" },
  { id: "faq", label: "FAQ", color: "#5b6b9a" },
];

/**
 * Landing, in the order the founder set: hero (try it free / see it in action) → reviews → videos edited by KivoEdit →
 * how it works in 3 steps → your AI → plans (the $1 trial first, then the monthly plans, once checkout is on; the free
 * beta card until then) → FAQ → footer. Reviews and numbers only ever show real data. KivoEdit's signature runs through
 * it: the page plays like an edit, with a timeline whose playhead follows the scroll, caption titles and cuts between
 * sections (components/marketing/Signature.tsx, TimelineRail.tsx).
 */
export default async function HomePage() {
  const signedIn = Boolean(await getSession().catch(() => null));
  const start = signedIn ? "/app" : "/login?next=%2Fapp";
  const offer = currentOffer();
  return (
    <>
      <Hero signedIn={signedIn} />
      <ReviewWall />
      <Cut time="00:00:12" label="Clip 02 · The styles" />
      <Showcase />
      <Cut time="00:00:24" label="Clip 03 · How it works" />
      <Steps signedIn={signedIn} />
      <Cut time="00:00:36" label="Clip 04 · Your AI" />
      <WorksWith titleClass="font-semibold tracking-[-0.035em]" />
      <Cut time="00:00:44" label="Clip 05 · Pricing" />
      <section id="pricing" aria-labelledby="pricing-h" className="scroll-mt-28 border-t border-edge bg-surface px-5 py-24 sm:py-28">
        <div className="mx-auto max-w-[1180px]">
          {offer.checkout ? (
            <>
              <Head id="pricing-h" title="Simple plans that count videos" sub="Every plan counts finished videos. Failed edits never count, and you can cancel in one click." />
              <TrialCard signedIn={signedIn} />
              <TrustedBy className="mt-10 justify-center" />
              <p className="mt-20 text-center text-[clamp(22px,2.2vw,28px)] font-semibold tracking-[-0.03em] text-snow">Or pick a monthly plan</p>
              <div className="mt-6">
                <PricingTable />
              </div>
            </>
          ) : (
            <>
              <Head id="pricing-h" title={offer.inviteOnly ? "Open to invited creators" : "Free while we're in beta"} sub="Paid plans and the $1 trial open after the beta." />
              <PricingBeta inviteOnly={offer.inviteOnly} />
            </>
          )}
        </div>
      </section>
      <section id="faq" aria-labelledby="faq-h" className="scroll-mt-28 px-5 py-24 sm:py-28">
        <div className="mx-auto max-w-[760px]">
          <Head id="faq-h" title="Got questions? We've got answers." className="mb-10 sm:mb-12" />
          <FaqTop
            checkout={offer.checkout}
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
                  Make my first video <IconArrowRight className="size-4" />
                </Link>
              </div>
            }
          />
        </div>
      </section>
      <Footer />
      <TimelineRail clips={RAIL} />
    </>
  );
}
