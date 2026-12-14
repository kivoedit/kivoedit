import type { Metadata } from "next";
import { TermsDoc } from "@/components/legal/terms";
import { LegalPage } from "@/components/marketing/Legal";

export const metadata: Metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return <TermsDoc Shell={LegalPage} />;
}
