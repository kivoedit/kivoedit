import type { Metadata } from "next";
import { TermsDoc } from "@/components/legal/terms";
import { SiteLegal } from "@/components/site/SiteLegal";

// The Terms of Service. Re-rendered every 10 minutes so the offer bar follows the server's settings.
export const revalidate = 600;

export const metadata: Metadata = { title: "Terms of Service", alternates: { canonical: "/terms" } };

export default function TermsV3() {
  return <TermsDoc Shell={SiteLegal} />;
}
