import Link from "next/link";
import { IconArrowRight } from "@/components/icons";
import { Footer } from "@/components/marketing/Footer";
import { Head } from "@/components/marketing/Landing";
import { TrialCard } from "@/components/marketing/LandingSections";
import { legal } from "@/components/marketing/Legal";
import { PricingTable } from "@/components/marketing/PricingTable";
import { ToolCards, ToolsFaq, ToolsFinalCta, ToolsHero, ToolsSteps } from "@/components/marketing/ToolsHome";
import { TrustedBy } from "@/components/marketing/TrustedBy";
import { TRIAL_CTA, TRIAL_HREF } from "@/lib/plans";

/**
 * Landing (all-in-one pivot, 2026-12-24): hero = the creator-tools studio → the four
 * tool cards (Caption AI, AI Scriptwriter, Title Generator, Viral Check) → how it works
 * → plans (the $1 trial first, then the monthly plans) → FAQ → crew CTA → footer.
 * The AI editor is hidden from the homepage and main messaging — its code and routes
 * stay alive, nothing is deleted — and returns as the headline product later.
 * One cached page for everyone (app/(marketing)/layout.tsx): no per-visitor server work.
 */
export default function HomePage() {
  return (
    <>
      <ToolsHero />
      <ToolCards />
      <ToolsSteps />
      <section id="pricing" aria-labelledby="pricing-h" className="scroll-mt-28 border-t border-edge bg-surface px-5 py-24 sm:py-28">
        <div className="mx-auto max-w-[1180px]">
          <Head id="pricing-h" title="Simple plans, every tool included" sub="Creator and Pro include Caption AI, AI Scriptwriter, Title Generator and Viral Check. No separate prices, cancel in one click." />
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
          <ToolsFaq />
          <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-[16px] border border-edge bg-white px-5 py-5 sm:flex-row sm:items-center sm:px-6">
            <div>
              <p className="text-[16px] font-semibold text-snow">Ready to make your next post?</p>
              <p className="mt-0.5 text-[14px] text-faint">
                Start with a caption, a script, or a viral check. Something else?{" "}
                <a href={`mailto:${legal().email}`} className="underline decoration-edge-2 underline-offset-4 hover:text-snow">
                  Write to us
                </a>
                .
              </p>
            </div>
            <Link href={TRIAL_HREF} className="if-out btn btn-primary btn-sm w-full sm:w-auto">
              {TRIAL_CTA} <IconArrowRight className="size-4" />
            </Link>
            <Link href="/tools" className="if-in btn btn-primary btn-sm w-full sm:w-auto">
              Open the tools <IconArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>
      <ToolsFinalCta />
      <Footer />
    </>
  );
}
