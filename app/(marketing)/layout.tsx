import { Nav } from "@/components/marketing/Nav";
import { SitePromo } from "@/components/site/SitePromo";
import { currentOffer } from "@/lib/offer";
import { Reveal } from "@/components/marketing/Reveal";
import { Tilt } from "@/components/marketing/Tilt";
import { display } from "../fonts";

/**
 * Marketing shell, in the dark studio theme (`.studio`, app/globals.css) with the 3D tilt on `data-tilt` cards: the pink announcement bar (scrolls away; its lines follow the real offer), the sticky pill header,
 * the page. Each page renders its own footer. Gabarito (`font-display`) is for the crew band and the beta cards.
 */
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${display.variable} studio relative text-snow`}>
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <SitePromo offer={currentOffer()} />
      <Nav />
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <Reveal />
      <Tilt />
    </div>
  );
}
