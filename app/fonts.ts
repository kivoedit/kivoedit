import { Gabarito } from "next/font/google";

/**
 * Gabarito, the headline font (`font-display`; docs/DESIGN.md), self-hosted by next/font. A layout that uses it puts
 * `display.variable` on its wrapper, so pages that don't use it never download it. Two weights: 900 for the hero,
 * 800 for section titles.
 */
export const display = Gabarito({ subsets: ["latin"], weight: ["800", "900"], variable: "--ff-display", display: "swap" });
