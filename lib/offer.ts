import { signupRestricted } from "./access";
import { billingEnabled } from "./billing-config";
import { TRIAL_CTA } from "./plans";

/**
 * What the public site offers right now, from the server's settings, so it never advertises what nobody can buy:
 * - checkout: payments are on (Whop is set up), so the $1 trial and the plans show;
 * - inviteOnly: not everyone can create an account (lib/access.ts).
 * The new marketing pages are cached and re-rendered every 10 minutes, so a change shows within 10 minutes.
 */
export interface Offer {
  checkout: boolean;
  inviteOnly: boolean;
}

export const currentOffer = (): Offer => ({ checkout: billingEnabled(), inviteOnly: signupRestricted() });

/** Where "try it" buttons go: the app (proxy.ts sends visitors who aren't signed in to the sign-in page first). */
export const START_HREF = "/app";

/** The main button's words for this offer. */
export const ctaLabel = (o: Offer) => (o.inviteOnly && !o.checkout ? "Join the beta" : TRIAL_CTA);
