import type { Metadata } from "next";
import { LicensesDoc } from "@/components/legal/licenses";
import { SiteLegal } from "@/components/site/SiteLegal";

// The Open-source notices. Re-rendered every 10 minutes so the offer bar follows the server's settings.
export const revalidate = 600;

export const metadata: Metadata = { title: "Open-source notices", alternates: { canonical: "/licenses" } };

export default function LicensesV3() {
  return <LicensesDoc Shell={SiteLegal} />;
}
