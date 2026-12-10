import type { Metadata } from "next";
import { PrivacyDoc } from "@/components/legal/privacy";
import { LegalPage } from "@/components/marketing/Legal";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return <PrivacyDoc Shell={LegalPage} />;
}
