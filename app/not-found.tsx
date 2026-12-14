import type { Metadata } from "next";
import { Footer } from "@/components/marketing/Footer";
import { NotFoundClip } from "@/components/marketing/NotFoundClip";
import MarketingLayout from "./(marketing)/layout";

export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: false } };

/** Every unknown address: the site's 404 (a clip missing from the timeline), inside the site's shell. */
export default function NotFound() {
  return (
    <MarketingLayout>
      <NotFoundClip />
      <Footer />
    </MarketingLayout>
  );
}
