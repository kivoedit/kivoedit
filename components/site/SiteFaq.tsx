import { FAQ } from "../marketing/faq";

export type FaqItem = (typeof FAQ)[number];

/** Questions by their wording, in that order (a question that was reworded drops out instead of breaking the page). */
export const faqItems = (qs: string[]) => qs.map((q) => FAQ.find((f) => f.q === q)).filter((f): f is FaqItem => Boolean(f));

/** Questions about paying, shown only while someone can pay (lib/offer.ts). */
export const isBillingQuestion = (f: FaqItem) => f.group === "Plans & billing" || /\b(plan|price|cost|trial)\b/i.test(f.q);
