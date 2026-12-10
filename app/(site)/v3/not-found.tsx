import type { Metadata } from "next";
import { SiteNotFound } from "@/components/site/SiteNotFound";

export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: false } };

/** The new site's 404, shown under /v3 while founders preview it; it replaces app/not-found.tsx when the new site goes live. */
export default function NotFoundV3() {
  return <SiteNotFound />;
}
