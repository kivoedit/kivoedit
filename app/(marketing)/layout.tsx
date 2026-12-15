import { Nav } from "@/components/marketing/Nav";
import { PromoBar } from "@/components/marketing/PromoBar";
import { Reveal } from "@/components/marketing/Reveal";

/**
 * Every marketing page is prerendered and served from cache to everyone, then re-rendered in the background at most
 * every 10 minutes (Incremental Static Regeneration), so a traffic spike costs no database work or rendering per
 * visit. Nothing here may read the request (cookies, headers, the session): the signed-in buttons are picked by CSS
 * (html[data-in], app/layout.tsx). The Dockerfile passes the public values these pages read at build time.
 */
export const revalidate = 600;

/**
 * Marketing shell: the promo bar (scrolls away), the sticky pill header, the page. Each page renders its own footer.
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
