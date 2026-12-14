import type { Metadata } from "next";
import { PrivacyDoc } from "@/components/legal/privacy";
import { SiteLegal } from "@/components/site/SiteLegal";

// The Privacy Policy. Re-rendered every 10 minutes so the offer bar follows the server's settings.
export const revalidate = 600;

export const metadata: Metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy" } };

export default function PrivacyV3() {
  return <PrivacyDoc Shell={SiteLegal} />;
}
