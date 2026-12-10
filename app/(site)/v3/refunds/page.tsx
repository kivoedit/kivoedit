import type { Metadata } from "next";
import { RefundsDoc } from "@/components/legal/refunds";
import { SiteLegal } from "@/components/site/SiteLegal";

// The new site's Refund Policy, previewed by founders (proxy.ts sends them here from /refunds). Re-rendered every 10 minutes
// so the offer bar follows the server's settings.
export const revalidate = 600;

export const metadata: Metadata = { title: "Refund Policy", alternates: { canonical: "/refunds" }, robots: { index: false, follow: false } };

export default function RefundsV3() {
  return <RefundsDoc Shell={SiteLegal} />;
}
