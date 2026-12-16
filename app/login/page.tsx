import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoMark } from "@/components/art";
import { Kivo } from "@/components/brand/Kivo";
import { Stitched } from "@/components/brand/Stitch";
import { TrialSteps } from "@/components/brand/TrialSteps";
import { ShowcaseVideo } from "@/components/marketing/media";
import { clipById } from "@/components/marketing/showcase-data";
import { INVITE_ONLY, signupRestricted } from "@/lib/access";
import { getSession } from "@/lib/api";
import { googleEnabled, turnstileSiteKey } from "@/lib/auth";
import { PLANS, TRIAL } from "@/lib/plans";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

/**
 * Only allow relative in-app redirects (no open redirects). Long enough for an MCP app's sign-in request
 * (/oauth/authorize carries the app's signed client id, its PKCE challenge and its state).
 */
const safeNext = (n: string | undefined) => (n && /^\/(?![\/\\])/.test(n) && !/[\\\s]/.test(n) && n.length < 4000 ? n : "/app");

/**
 * A failed sign-in comes back here as ?error=CODE (an expired email link, a refused Google sign-in). Each code maps to
 * a fixed message: the error_description in the link is never shown, so a crafted link can't put words on this page.
 */
function signInError(code: string | undefined): string | null {
  if (!code) return null;
  if (code === "INVITE_ONLY") return INVITE_ONLY;
  if (code === "INVALID_TOKEN") return "That sign-in link has expired or was already used. Ask for a new one below.";
  return "Sign-in didn't finish. Please try again.";
}

/** Real KivoEdit edits (stock footage) fanned behind Kivo on the welcome side. */
const FAN: Array<[string, number, number]> = [
  ["look-gilded", -10, 24],
  ["look-headline", 0, 0],
  ["look-velvet", 10, 24],
];

/** How the email link works, so nobody waits for a password box that never comes. */
const LINK_STEPS: Array<[string, string]> = [
  ["Enter your email", "Or continue with Google"],
  ["Open the link we send", "It works once, for 10 minutes"],
  ["You're in", "Straight back to where you were going"],
];

/**
 * Sign up / sign in, in two panels. Left: the form (Google first, then the email link). Right, on large screens:
 * Kivo waving in front of three real edits, how the email link works and, unless sign-up is invite-only, the $1 trial
 * step by step. Phones get Kivo above the title. Google and email both create the account on first use, for the
 * addresses SIGNUP_ALLOWLIST allows (lib/access.ts).
 */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getSession().catch(() => null)) redirect(next);
  const trial = next.includes("plan=trial");
  const plan = PLANS[TRIAL.plan];
  // Invite-only (SIGNUP_ALLOWLIST set): no sign-up offer on the page; strangers are told before they ask for a link.
  const inviteOnly = signupRestricted();
  return (
    <div className="grid min-h-dvh grid-cols-1 bg-canvas text-snow lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Link href="/" aria-label="KivoEdit home" className="anim-header inline-flex min-h-11 items-center gap-2.5 self-start">
          <span className="grid size-11 place-items-center rounded-full bg-white shadow-nav">
            <LogoMark className="size-[62%]" />
          </span>
          <span className="text-[19px] font-extrabold tracking-[-0.04em]">KivoEdit</span>
        </Link>
        <main className="flex flex-1 items-center justify-center py-10">
          <div className="anim w-full max-w-[420px]" style={{ ["--d" as string]: "80ms" }}>
            <div className="mb-5 flex items-end gap-3 lg:hidden">
              <Kivo size={76} mood="wave" eager nap={false} />
              <p className="login-bubble-m">Hi! I&apos;m Kivo. Let&apos;s get you in.</p>
            </div>
            {!inviteOnly && !trial && (
              <p className="site-chip w-fit">
                <span className="rounded-full bg-deep px-2 py-0.5 text-[11.5px] font-bold text-white">${TRIAL.price}</span>
                for {TRIAL.days} days of {plan.name}
              </p>
            )}
            <h1 className="mt-6 font-display text-[clamp(36px,4.2vw,48px)] font-extrabold leading-[1.04] tracking-[-0.04em] text-snow">
              Welcome to <Stitched delay={600}>KivoEdit</Stitched>
            </h1>
            <p className="mt-3 text-[16px] leading-[1.55] text-fog">
              {inviteOnly ? <>{INVITE_ONLY} Sign in with the address you were invited with.</> : <>Sign up or sign in. It&apos;s the same button, and it takes seconds.</>}
            </p>
            {trial && (
              <div className="login-trial mt-5">
                <span aria-hidden className="login-trial-price">
                  ${TRIAL.price}
                </span>
                <p className="text-[13.5px] leading-snug text-snow">
                  Sign in to start your <strong>${TRIAL.price} trial</strong>: {TRIAL.days} days of {plan.name}, then ${plan.usd.monthly}/mo. Cancel anytime.
                </p>
              </div>
            )}
            <LoginForm next={next} googleEnabled={googleEnabled} turnstileSiteKey={turnstileSiteKey()} initialError={signInError(sp.error)} />
            <p className="mt-8 text-center text-[12.5px] leading-relaxed text-faint">
              By continuing you agree to our{" "}
              <Link href="/terms" className="text-fog underline underline-offset-2 hover:text-snow">
                Terms
              </Link>{" "}
              and confirm you&apos;ve read our{" "}
              <Link href="/privacy" className="text-fog underline underline-offset-2 hover:text-snow">
                Privacy Policy
              </Link>{" "}
              and{" "}
              <Link href="/cookies" className="text-fog underline underline-offset-2 hover:text-snow">
                Cookie Policy
              </Link>
              .
            </p>
          </div>
        </main>
      </div>

      <aside aria-label="About signing in" className="relative hidden p-3 lg:block">
        <div className="login-side knit">
          <div aria-hidden className="login-stage">
            <div className="relative flex justify-center">
              {FAN.map(([id, rot, drop], k) => {
                const clip = clipById(id);
                return clip ? (
                  <div key={id} className="login-fan anim" style={{ transform: `translateY(${drop}px) rotate(${rot}deg)`, zIndex: k === 1 ? 3 : 1, ["--d" as string]: `${200 + k * 90}ms` }}>
                    <ShowcaseVideo clip={clip} />
                  </div>
                ) : null;
              })}
            </div>
            <div className="login-kivo">
              <p className="login-bubble">
                Hi! I&apos;m Kivo.
                <span className="block font-medium text-fog">Sign in and the crew starts on your video.</span>
              </p>
              <Kivo size={150} mood="wave" eager nap={false} />
            </div>
          </div>

          <div className="relative mx-auto mt-8 w-full max-w-[560px] px-6 pb-8">
            <div className="login-card">
              <p className="text-[12px] font-bold uppercase tracking-[0.08em] text-faint">How the email link works</p>
              <ol className="mt-3 grid gap-3 sm:grid-cols-3">
                {LINK_STEPS.map(([t, s], i) => (
                  <li key={t} className="flex gap-2.5">
                    <span className="login-step">{i + 1}</span>
                    <span className="min-w-0">
                      <span className="block text-[14px] font-semibold leading-tight text-snow">{t}</span>
                      <span className="mt-0.5 block text-[12.5px] leading-snug text-faint">{s}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            {!inviteOnly && (
              <div className="mt-3">
                <p className="sr-only">How the ${TRIAL.price} trial works</p>
                <TrialSteps />
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
