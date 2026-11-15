import { Agents, Capabilities, CaptionFonts, ClosingCta, Depth, H2, Hero, HowItWorks, Styles } from "@/components/marketing/Landing";
import { PricingTable } from "@/components/marketing/PricingTable";
import { FaqList } from "@/components/marketing/Sections";
import { getSession } from "@/lib/api";
import { PLANS } from "@/lib/plans";

export default async function HomePage() {
  const session = await getSession().catch(() => null);
  const appUrl = (process.env.APP_URL || "https://volt.app").replace(/\/$/, "");
  const signedIn = Boolean(session);
  const perVideo = (PLANS.agent.usd.monthly / PLANS.agent.videos).toFixed(2);
  return (
    <>
      <Hero signedIn={signedIn} />
      <Capabilities />
      <Styles />
      <CaptionFonts />
      <HowItWorks signedIn={signedIn} />
      <Depth />
      <Agents appUrl={appUrl} />
      <section id="pricing" className="scroll-mt-24 border-t border-edge/70">
        <div className="mx-auto max-w-6xl px-5 py-24 sm:py-28">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <H2>
              Count videos, <em>not credits.</em>
            </H2>
            <p className="mt-4 text-[17px] text-fog">Edit through your own AI for less, or get the full Volt editor. Failed edits never count. Cancel in one click.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2 text-[13px]">
              {[`From $${perVideo} a video`, "vs $30–150 for a freelance editor", "~2 minutes vs 1–5 hours by hand"].map((t, i) => (
                <span key={t} className={i === 0 ? "rounded-lg bg-volt px-2.5 py-1 font-semibold text-ink" : "rounded-lg border border-edge px-2.5 py-1 text-fog"}>
                  {t}
                </span>
              ))}
            </div>
          </div>
          <PricingTable />
        </div>
      </section>
      <section className="border-t border-edge/70">
        <div className="mx-auto max-w-3xl px-5 py-24 sm:py-28">
          <H2 className="mb-10 text-center">Questions, answered.</H2>
          <FaqList limit={8} />
        </div>
      </section>
      <ClosingCta signedIn={signedIn} />
    </>
  );
}
