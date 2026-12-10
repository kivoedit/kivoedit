import type { Metadata } from "next";
import { CookiesDoc } from "@/components/legal/cookies";
import { SiteLegal } from "@/components/site/SiteLegal";

// The new site's Cookie Policy, previewed by founders (proxy.ts sends them here from /cookies). Re-rendered every 10 minutes
// so the offer bar follows the server's settings.
export const revalidate = 600;

export const metadata: Metadata = { title: "Cookie Policy", alternates: { canonical: "/cookies" }, robots: { index: false, follow: false } };

export default function CookiesV3() {
  return <CookiesDoc Shell={SiteLegal} />;
}
