import type { Metadata } from "next";
import { Hero } from "@/components/site/Hero";
import { HowItWorks } from "@/components/site/HowItWorks";
import { ScrollStory } from "@/components/site/ScrollStory";
import { SectionHead } from "@/components/site/SectionHead";
import { SiteFaq } from "@/components/site/SiteFaq";
import { SitePricing } from "@/components/site/SitePricing";
import { StyleCrew } from "@/components/site/StyleCrew";
import { WatchItEdit } from "@/components/site/WatchItEdit";
import { WorksWith } from "@/components/site/WorksWith";
import { currentOffer } from "@/lib/offer";

// Cached, and rendered again at most every 10 minutes so the offer follows the server's settings (lib/offer.ts).
export const revalidate = 600;

// The new home page, in preview: founders see it at / after /api/preview?v3=1 (proxy.ts). Kept out of search until
// it replaces the old one.
export const metadata: Metadata = {
  title: { absolute: "KivoEdit: the #1 AI editing platform" },
  description: "Drop in your raw clips and Kivo cuts the pauses, writes the captions, adds music and a look, and hands you a video that's ready to post.",
  alternates: { canonical: "/" },
  robots: { index: false, follow: false },
};

export default function HomeV3() {
  const offer = currentOffer();
  return (
    <>
      <Hero offer={offer} />
      <ScrollStory />
      <StyleCrew className="pb-20 sm:pb-28" />
      <HowItWorks />
      <section aria-labelledby="watch-h" className="px-5 py-20 sm:py-28">
        <SectionHead id="watch-h" eyebrow="🎬 Live status" title="Watch Kivo edit" sub="Every step shows up as it happens, with what Kivo found and how far along it is. Leave the page and it keeps going." />
        <div className="mt-12">
          <WatchItEdit />
        </div>
      </section>
      <WorksWith />
      <SitePricing offer={offer} />
      <SiteFaq offer={offer} />
    </>
  );
}
