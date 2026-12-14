import type { Metadata } from "next";
import { LicensesDoc } from "@/components/legal/licenses";
import { LegalPage } from "@/components/marketing/LegalPage";

// The Open-source notices. Re-rendered every 10 minutes so the announcement bar follows the server's settings.
export const revalidate = 600;

export const metadata: Metadata = { title: "Open-source notices", alternates: { canonical: "/licenses" } };

export default function LicensesPage() {
  return <LicensesDoc Shell={LegalPage} />;
}
