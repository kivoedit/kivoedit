import { Nav } from "@/components/marketing/Nav";
import { PromoBar } from "@/components/marketing/PromoBar";
import { Reveal } from "@/components/marketing/Reveal";

/**
 * Marketing shell: Dropmax's promo bar (scrolls away), Ref 01's sticky pill header, the page. Each page closes with
 * the blue footer itself (the home page folds it into its $1 finale).
 */
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative text-snow">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <PromoBar />
      <Nav />
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <Reveal />
    </div>
  );
}
