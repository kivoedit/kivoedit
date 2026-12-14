import type { Metadata } from "next";
import { SiteNotFound } from "@/components/site/SiteNotFound";
import SiteLayout from "./(site)/layout";

export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: false } };

/** Every unknown address: the site's 404 (Kivo looking a little lost), inside the site's shell. */
export default function NotFound() {
  return (
    <SiteLayout>
      <SiteNotFound />
    </SiteLayout>
  );
}
