import type { Metadata } from "next";
import { RefundsDoc } from "@/components/legal/refunds";
import { LegalPage } from "@/components/marketing/Legal";

export const metadata: Metadata = { title: "Refund Policy" };

export default function RefundsPage() {
  return <RefundsDoc Shell={LegalPage} />;
}
