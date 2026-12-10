import type { Metadata } from "next";
import { TermsDoc } from "@/components/legal/terms";
import { SiteLegal } from "@/components/site/SiteLegal";

// The new site's Terms of Service, previewed by founders (proxy.ts sends them here from /terms). Re-rendered every 10 minutes
// so the offer bar follows the server's settings.
export const revalidate = 600;

export const metadata: Metadata = { title: "Terms of Service", alternates: { canonical: "/terms" }, robots: { index: false, follow: false } };

export default function TermsV3() {
  return <TermsDoc Shell={SiteLegal} />;
}
