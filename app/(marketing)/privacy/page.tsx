import type { Metadata } from "next";
import { PrivacyDoc } from "@/components/legal/privacy";
import { LegalPage } from "@/components/marketing/LegalPage";

// The Privacy Policy. Re-rendered every 10 minutes so the announcement bar follows the server's settings.
export const revalidate = 600;

export const metadata: Metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return <PrivacyDoc Shell={LegalPage} />;
}
