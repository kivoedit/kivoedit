import type { ReactNode } from "react";
import { Footer } from "./Footer";

/**
 * Shared layout and facts for the legal pages. The operator's details come from env (LEGAL_ENTITY, LEGAL_ADDRESS,
 * LEGAL_JURISDICTION, SUPPORT_EMAIL) and show as clear placeholders until set — production warns when they're missing.
 * These documents are a solid starting point, not legal advice: have a lawyer review them for your country.
 */
export const legal = () => ({
  entity: process.env.LEGAL_ENTITY || "[the company or person operating KivoEdit]",
  address: process.env.LEGAL_ADDRESS || "[business address]",
  jurisdiction: process.env.LEGAL_JURISDICTION || "[country / state]",
  email: process.env.SUPPORT_EMAIL || "support@example.com",
});

export const UPDATED = "16 November 2026";

/** What a legal document is drawn in (components/legal): this page's look, or the new site's (components/site/SiteLegal.tsx). */
export type LegalShell = (p: { title: string; intro: ReactNode; updated?: string; children: ReactNode }) => ReactNode;

export function LegalPage({ title, intro, updated = UPDATED, children }: { title: string; intro: ReactNode; updated?: string; children: ReactNode }) {
  return (
    <div className="relative isolate overflow-hidden">
    <article className="mx-auto max-w-3xl px-5 pb-24 pt-16 text-[15.5px] leading-[1.7] text-fog sm:pt-24 [&_a]:font-medium [&_a]:text-snow [&_a]:underline [&_a]:underline-offset-2 [&_h2]:mb-3 [&_h2]:mt-12 [&_h2]:text-[24px] [&_h2]:font-semibold [&_h2]:tracking-[-0.02em] [&_h2]:text-snow [&_h3]:mt-6 [&_h3]:font-semibold [&_h3]:text-snow [&_li]:mt-1.5 [&_p]:mt-3 [&_strong]:text-snow [&_table]:mt-4 [&_table]:w-full [&_table]:text-left [&_table]:text-[14px] [&_td]:border-t [&_td]:border-edge [&_td]:py-2.5 [&_td]:pr-4 [&_td]:align-top [&_th]:pb-2 [&_th]:pr-4 [&_th]:font-semibold [&_th]:text-snow [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
      <p className="liquid-glass anim-up-10 inline-flex items-center gap-2.5 rounded-lg px-3 py-2">
        <span aria-hidden className="size-1.5 rounded-full bg-snow" />
        <span className="eyebrow text-fog">Last updated {updated}</span>
      </p>
      <h1 className="anim-up-20 mt-6 text-[clamp(40px,5.6vw,68px)] font-medium leading-[1.06] tracking-[-0.035em] text-snow [--d:100ms]">{title}</h1>
      <div className="anim-up-20 mt-6 text-[17px] text-snow/80 [--d:200ms]">{intro}</div>
      {children}
    </article>
    <Footer />
    </div>
  );
}
