import type { ReactNode } from "react";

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

/** What a legal document is drawn in (components/legal): the site's look, components/marketing/LegalPage.tsx. */
export type LegalShell = (p: { title: string; intro: ReactNode; updated?: string; children: ReactNode }) => ReactNode;
