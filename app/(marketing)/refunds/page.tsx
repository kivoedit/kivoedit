import type { Metadata } from "next";
import { RefundsDoc } from "@/components/legal/refunds";
import { LegalPage } from "@/components/marketing/LegalPage";

// The Refund Policy. Re-rendered every 10 minutes so the announcement bar follows the server's settings.
export const revalidate = 600;

export const metadata: Metadata = { title: "Refund Policy", alternates: { canonical: "/refunds" } };

export default function RefundsPage() {
  return <RefundsDoc Shell={LegalPage} />;
}
