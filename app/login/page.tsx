import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoMark } from "@/components/art";
import { IconCheck } from "@/components/icons";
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

/** Real KivoEdit edits (stock footage) fanned on the showcase side. */
const FAN: Array<[string, number, number]> = [
  ["travel", -9, 26],
  ["gym", 0, 0],
  ["cooking", 9, 26],
];

/**
 * Sign up / sign in: one white page, Google first (white, 56px), then the email link with the glossy primary
 * button. Large screens get a showcase panel: the hero's WebGL light and three real edits.
 * Google and email both create the account on first use, for the addresses SIGNUP_ALLOWLIST allows (lib/access.ts).
 */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getSession().catch(() => null)) redirect(next);
  const trial = next.includes("plan=trial");
  // Invite-only (SIGNUP_ALLOWLIST set): no sign-up offer on the page; strangers are told before they ask for a link.
  const inviteOnly = signupRestricted();
  return (
    <div className="grid min-h-dvh bg-canvas text-snow lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Link href="/" aria-label="KivoEdit home" className="anim-header inline-flex items-center gap-2.5 self-start">
          <span className="grid size-11 place-items-center rounded-full bg-white shadow-nav">
            <LogoMark className="size-[62%]" />
          </span>
          <span className="text-[19px] font-extrabold tracking-[-0.04em]">KivoEdit</span>
        </Link>
        <div className="flex flex-1 items-center justify-center py-12">
          <div className="anim w-full max-w-[420px]" style={{ ["--d" as string]: "80ms" }}>
            {!inviteOnly && !trial && (
              <p className="chip-glass inline-flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 text-[13px] font-medium text-fog">
                <span className="rounded-full bg-deep px-2 py-0.5 text-[11.5px] font-bold text-white">${TRIAL.price}</span>
                for {TRIAL.days} days of {PLANS[TRIAL.plan].name}
              </p>
            )}
            <h1 className="text-depth mt-6 text-[clamp(34px,4vw,44px)] font-semibold leading-[1.06] tracking-[-0.04em]">
              Welcome to <span className="accent">KivoEdit</span>
            </h1>
            <p className="mt-2.5 text-[16px] text-fog">
              {inviteOnly ? <>{INVITE_ONLY} Sign in with the address you were invited with.</> : <>Sign up or sign in. It&apos;s the same button, and it takes seconds.</>}
            </p>
            {trial && (
              <p className="mt-5 rounded-[14px] bg-surface px-4 py-3 text-[13.5px] leading-snug text-snow ring-1 ring-edge">
                Sign in to start your <strong>${TRIAL.price} trial</strong>: {TRIAL.days} days of {PLANS[TRIAL.plan].name}, then ${PLANS[TRIAL.plan].usd.monthly}/mo, cancel anytime.
              </p>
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
        </div>
      </div>

      <aside aria-hidden className="relative hidden p-3 lg:block">
        <div className="relative isolate flex h-full min-h-[640px] flex-col items-center justify-center overflow-hidden rounded-[32px] bg-surface">
          <div className="relative flex justify-center">
            {FAN.map(([id, rot, drop], k) => {
              const clip = clipById(id);
              return clip ? (
                <div
                  key={id}
                  className="anim relative -mx-5 aspect-[9/16] w-[180px] overflow-hidden rounded-[24px] border-[5px] border-white bg-night-4 shadow-[0_30px_60px_-30px_rgb(12_12_12/0.4)] xl:w-[200px]"
                  style={{ transform: `translateY(${drop}px) rotate(${rot}deg)`, zIndex: k === 1 ? 3 : 1, ["--d" as string]: `${200 + k * 90}ms` }}
                >
                  <ShowcaseVideo clip={clip} />
                </div>
              ) : null;
            })}
          </div>
          <div className="relative mt-14 max-w-md px-8 text-center">
            <p className="text-[28px] font-semibold leading-[1.12] tracking-[-0.035em]">
              Raw clips in. <b className="font-bold">Finished videos</b> <span className="ink-underline">out.</span>
            </p>
            <ul className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[14px] text-fog">
              {["Cuts and captions", "Music and motion graphics", "Change anything by chatting"].map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5">
                  <IconCheck className="size-4 text-snow" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>
    </div>
  );
}
