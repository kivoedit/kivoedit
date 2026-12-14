import type { Metadata } from "next";
import { CookiesDoc } from "@/components/legal/cookies";
import { SiteLegal } from "@/components/site/SiteLegal";

// The Cookie Policy. Re-rendered every 10 minutes so the offer bar follows the server's settings.
export const revalidate = 600;

export const metadata: Metadata = { title: "Cookie Policy", alternates: { canonical: "/cookies" } };

export default function CookiesV3() {
  return <CookiesDoc Shell={SiteLegal} />;
}
