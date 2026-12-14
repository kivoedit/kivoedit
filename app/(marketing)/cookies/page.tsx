import type { Metadata } from "next";
import { CookiesDoc } from "@/components/legal/cookies";
import { LegalPage } from "@/components/marketing/LegalPage";

// The Cookie Policy. Re-rendered every 10 minutes so the announcement bar follows the server's settings.
export const revalidate = 600;

export const metadata: Metadata = { title: "Cookie Policy", alternates: { canonical: "/cookies" } };

export default function CookiesPage() {
  return <CookiesDoc Shell={LegalPage} />;
}
