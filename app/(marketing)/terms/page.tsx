import type { Metadata } from "next";
import { TermsDoc } from "@/components/legal/terms";
import { LegalPage } from "@/components/marketing/LegalPage";

// The Terms of Service. Re-rendered every 10 minutes so the announcement bar follows the server's settings.
export const revalidate = 600;

export const metadata: Metadata = { title: "Terms of Service", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return <TermsDoc Shell={LegalPage} />;
}
