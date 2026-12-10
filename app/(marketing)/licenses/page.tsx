import type { Metadata } from "next";
import { LicensesDoc } from "@/components/legal/licenses";
import { LegalPage } from "@/components/marketing/Legal";

export const metadata: Metadata = { title: "Open-source notices" };

export default function LicensesPage() {
  return <LicensesDoc Shell={LegalPage} />;
}
