import type { Metadata } from "next";
import { notFound } from "next/navigation";

// The 404's title comes from the page that called notFound(), so it's set here too.
export const metadata: Metadata = { title: "Page not found", robots: { index: false, follow: false } };

/** Any other address under /v3 shows the new site's 404 (app/(site)/v3/not-found.tsx), inside the new site's shell. */
export default function MissingV3() {
  notFound();
}
