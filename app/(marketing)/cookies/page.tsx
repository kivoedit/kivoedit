import type { Metadata } from "next";
import { CookiesDoc } from "@/components/legal/cookies";
import { LegalPage } from "@/components/marketing/Legal";

export const metadata: Metadata = { title: "Cookie Policy" };

export default function CookiesPage() {
  return <CookiesDoc Shell={LegalPage} />;
}
