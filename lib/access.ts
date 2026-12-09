import { billingEnabled } from "./billing-config";
import { PLANS, type Plan } from "./plans";

/**
 * Access for the private test, from two comma-separated lists of email addresses (any case):
 * - SIGNUP_ALLOWLIST: who may create an account. An entry like "@example.com" allows that whole domain. Unset or
 *   empty: anyone can sign up. People who already have an account can always sign in.
 * - FOUNDER_EMAILS: accounts that get the Pro plan's limits while checkout is off, with no subscription.
 */

const norm = (s: string) => s.normalize("NFC").trim().toLowerCase();
const list = (name: string) => (process.env[name] ?? "").split(",").map(norm).filter(Boolean);

/** What an address that may not sign up is told, on the sign-in form and after a refused Google sign-in. */
export const INVITE_ONLY = "KivoEdit is invite-only for now.";

/** True while SIGNUP_ALLOWLIST limits who can create an account. */
export const signupRestricted = () => list("SIGNUP_ALLOWLIST").length > 0;

/** May `email` create an account? Always yes while SIGNUP_ALLOWLIST is unset or empty. */
export function canSignUp(email: string): boolean {
  const allowed = list("SIGNUP_ALLOWLIST");
  if (!allowed.length) return true;
  const address = norm(email);
  const at = address.lastIndexOf("@");
  if (at < 1) return false;
  const domain = address.slice(at); // "@example.com"
  return allowed.some((entry) => (entry.startsWith("@") ? entry === domain : entry === address));
}

/** A founder: listed in FOUNDER_EMAILS, while checkout is off. Once checkout is on, founders get the plan they pay for. */
export function isFounder(email: string | null | undefined): boolean {
  if (!email || billingEnabled()) return false;
  return list("FOUNDER_EMAILS").includes(norm(email));
}

/** The plan a user's limits come from: Pro for a founder, otherwise their own plan. */
export const effectivePlan = (own: Plan, email: string | null | undefined): Plan => (isFounder(email) ? PLANS.pro : own);
