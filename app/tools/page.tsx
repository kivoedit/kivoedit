import type { Metadata } from "next";
import { Footer } from "@/components/marketing/Footer";
import { Nav } from "@/components/marketing/Nav";
import { ToolCards, ToolsFinalCta, ToolsHero, ToolsSteps } from "@/components/marketing/ToolsHome";

/** /tools — the all-in-one studio hub: every KivoEdit creator tool in one organized place. */
export const metadata: Metadata = {
  title: "Tools",
  description: "Caption AI, AI Scriptwriter, Title Generator and Viral Check — every tool your next video needs, included with Creator and Pro.",
};

export default function ToolsPage() {
  return (
    <div className="relative text-snow">
      <a href="#main" className="skip-link">Skip to main content</a>
      <Nav />
      <main id="main" tabIndex={-1} className="outline-none">
        <ToolsHero />
        <ToolCards />
        <ToolsSteps />
        <ToolsFinalCta />
      </main>
      <Footer />
    </div>
  );
}
