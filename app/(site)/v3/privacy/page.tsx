import type { Metadata } from "next";
import { PrivacyDoc } from "@/components/legal/privacy";
import { SiteLegal } from "@/components/site/SiteLegal";

// The new site's Privacy Policy, previewed by founders (proxy.ts sends them here from /privacy). Re-rendered every 10 minutes
// so the offer bar follows the server's settings.
export const revalidate = 600;

export const metadata: Metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy" }, robots: { index: false, follow: false } };

export default function PrivacyV3() {
  return <PrivacyDoc Shell={SiteLegal} />;
}
