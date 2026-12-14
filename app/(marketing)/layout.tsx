import { Nav } from "@/components/marketing/Nav";
import { SitePromo } from "@/components/site/SitePromo";
import { currentOffer } from "@/lib/offer";
import { Reveal } from "@/components/marketing/Reveal";

/**
 * Marketing shell: the pink announcement bar (scrolls away; it offers the $1 trial only while checkout is on), the sticky pill header, the page. Each page renders its own footer.
 */
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative text-snow">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <SitePromo offer={currentOffer()} />
      <Nav />
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <Reveal />
    </div>
  );
}
