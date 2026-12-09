import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins/magic-link";
import { db } from "@/db";
import { account, session, user, verification } from "@/db/schema";
import { canSignUp, INVITE_ONLY } from "./access";
import { alert } from "./alert";
import { reserveSignInEmail, sendMagicLinkEmail, SignInEmailLimited } from "./email";

export const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/** Cloudflare Turnstile on the email sign-in: on only when both keys are set (the site key reaches the page at request time). */
export const turnstileSiteKey = () => (process.env.TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY ? process.env.TURNSTILE_SITE_KEY : null);

/**
 * Check a Turnstile token with Cloudflare. If Cloudflare can't be reached the check passes (and alerts): the per-address
 * and per-IP limits still apply, and a Cloudflare outage shouldn't lock everyone out.
 */
async function turnstilePasses(token: string | null, ip: string | null): Promise<boolean> {
  if (!token || token.length > 2048) return false;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY!, response: token, ...(ip ? { remoteip: ip } : {}) }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`siteverify answered ${res.status}`);
    return ((await res.json()) as { success?: boolean }).success === true;
  } catch (e) {
    alert("turnstile-unreachable", `Turnstile check skipped, Cloudflare unreachable: ${e instanceof Error ? e.message : e}`);
    return true;
  }
}

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [process.env.APP_URL, process.env.BETTER_AUTH_URL].filter((o): o is string => Boolean(o)),
  rateLimit: {
    enabled: process.env.NODE_ENV === "production",
    window: 60,
    max: 100,
    // Magic links send email: keep them scarce per IP.
    customRules: { "/sign-in/magic-link": { window: 60, max: 3 }, "/magic-link/verify": { window: 60, max: 10 } },
  },
  advanced: { ipAddress: { ipAddressHeaders: ["x-forwarded-for"] } },
  database: drizzleAdapter(db, { provider: "pg", schema: { user, session, account, verification } }),
  socialProviders: googleEnabled
    ? { google: { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET!, prompt: "select_account" } }
    : {},
  user: {
    additionalFields: {
      plan: { type: "string", required: false, defaultValue: "free", input: false },
    },
  },
  session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  databaseHooks: {
    user: {
      create: {
        // Every new account, by email link or Google, passes the invite list (SIGNUP_ALLOWLIST, lib/access.ts). The
        // error sends the browser back to the sign-in page with ?error=INVITE_ONLY.
        before: async (u) => {
          if (!canSignUp(u.email)) throw new APIError("FORBIDDEN", { code: "INVITE_ONLY", message: INVITE_ONLY });
        },
      },
    },
  },
  hooks: {
    // Before a sign-in email goes out: the Turnstile check (when configured), the invite list for an address with no
    // account yet, then the per-address limit (lib/email.ts).
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/magic-link") return;
      if (turnstileSiteKey()) {
        const ip = ctx.headers?.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
        if (!(await turnstilePasses(ctx.headers?.get("x-turnstile-token") ?? null, ip))) {
          throw new APIError("FORBIDDEN", { message: "Please complete the quick check above, then try again." });
        }
      }
      const email = (ctx.body as { email?: unknown } | undefined)?.email;
      if (typeof email === "string" && email.includes("@")) {
        if (!canSignUp(email) && !(await ctx.context.internalAdapter.findUserByEmail(email.trim()))) {
          throw new APIError("FORBIDDEN", { code: "INVITE_ONLY", message: INVITE_ONLY });
        }
        try {
          await reserveSignInEmail(email);
        } catch (e) {
          if (e instanceof SignInEmailLimited) throw new APIError("TOO_MANY_REQUESTS", { message: e.message });
          throw e;
        }
      }
    }),
  },
  plugins: [
    magicLink({
      expiresIn: 600,
      // Only a hash of each link's token is stored, so a database leak can't be used to sign in.
      storeToken: "hashed",
      sendMagicLink: async ({ email, url }) => sendMagicLinkEmail(email, url),
    }),
    nextCookies(),
  ],
});

export type SessionUser = typeof auth.$Infer.Session.user;
