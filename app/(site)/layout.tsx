import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { SitePromo } from "@/components/site/SitePromo";
import { currentOffer } from "@/lib/offer";
import { display } from "../fonts";

/**
 * The new site's shell (docs/DESIGN.md, "The new look"): the offer bar, the floating black nav, the page, the footer.
 * Nothing here reads the session, so every page under it can be cached.
 */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  const offer = currentOffer();
  return (
    <div className={`${display.variable} site-root relative text-ink`}>
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <SitePromo offer={offer} />
      <SiteNav offer={offer} />
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
