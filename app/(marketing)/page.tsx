import { ChatEditing, Compare, ConnectAI, Eyebrow, FinalCta, H2, Hero, HowItWorks, MotionGraphics, Platforms, PricingTeaser, StyleGallery, Transformation, UseCases } from "@/components/marketing/Landing";
import { FaqList } from "@/components/marketing/Sections";
import { getSession } from "@/lib/api";

export default async function HomePage() {
  const session = await getSession().catch(() => null);
  const appUrl = (process.env.APP_URL || "https://volt.app").replace(/\/$/, "");
  const signedIn = Boolean(session);
  return (
    <>
      <Hero signedIn={signedIn} />
      <Platforms />
      <Transformation />
      <HowItWorks />
      <StyleGallery />
      <MotionGraphics />
      <ChatEditing />
      <UseCases />
      <Compare />
      <ConnectAI appUrl={appUrl} />
      <PricingTeaser />
      <section className="bg-night">
        <div className="mx-auto max-w-3xl px-5 py-28">
          <div className="mb-10 text-center">
            <Eyebrow className="justify-center">FAQ</Eyebrow>
            <H2 className="mt-5">Questions, answered.</H2>
          </div>
          <FaqList limit={7} />
        </div>
      </section>
      <FinalCta signedIn={signedIn} />
    </>
  );
}
