import type { Metadata } from "next";
import { LicensesDoc } from "@/components/legal/licenses";
import { SiteLegal } from "@/components/site/SiteLegal";

// The new site's Open-source notices, previewed by founders (proxy.ts sends them here from /licenses). Re-rendered every 10 minutes
// so the offer bar follows the server's settings.
export const revalidate = 600;

export const metadata: Metadata = { title: "Open-source notices", alternates: { canonical: "/licenses" }, robots: { index: false, follow: false } };

export default function LicensesV3() {
  return <LicensesDoc Shell={SiteLegal} />;
}
