import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/art";
import { PhoneMock } from "@/components/marketing/mock";
import { getSession } from "@/lib/api";
import { googleEnabled } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in" };

/** Only allow relative in-app redirects (no open redirects). */
const safeNext = (n: string | undefined) => (n && /^\/(?![\/\\])/.test(n) && !/[\\\s]/.test(n) && n.length < 500 ? n : "/app");

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getSession().catch(() => null)) redirect(next);
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-night text-snow">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[620px] bg-[radial-gradient(55%_60%_at_50%_0%,rgb(190_206_22/0.16),transparent_70%)]" />
      <div className="pointer-events-none absolute inset-0 hidden items-center justify-between px-[4vw] lg:flex" aria-hidden>
        <div className="flex flex-col gap-6 opacity-80">
          <PhoneMock scene="podcast" grade="vlog" caption="bold" words={["the", "best", "advice", "I", "ever", "got"]} className="w-40 -rotate-6" />
          <PhoneMock scene="beach" grade="aesthetic" caption="minimal" words={["slow", "mornings", "by", "the", "sea"]} className="ml-16 w-36 rotate-3" />
        </div>
        <div className="flex flex-col items-end gap-6 opacity-80">
          <PhoneMock scene="gym" grade="hype" caption="impact" words={["one", "more", "rep"]} hook="DAY 47" className="w-40 rotate-6" />
          <PhoneMock scene="city" grade="vlog" caption="comic" words={["when", "the", "beat", "drops"]} className="mr-16 w-36 -rotate-3" />
        </div>
      </div>
      <div className="relative z-[2] px-6 py-6">
        <Logo dark />
      </div>
      <div className="relative z-[2] flex flex-1 items-center justify-center px-5 pb-16">
        <div className="w-full max-w-[400px] rounded-[28px] border border-edge-2 bg-night-2/85 p-8 shadow-[0_40px_120px_-30px_rgb(0_0_0/0.9)] backdrop-blur-xl">
          <h1 className="text-center font-display text-3xl font-extrabold tracking-[-0.04em]">Welcome to Volt</h1>
          <p className="mt-2 text-center text-sm text-fog">Sign in or create your account — same button.</p>
          <LoginForm next={next} googleEnabled={googleEnabled} />
          <p className="mt-8 text-center text-xs text-fog">
            By continuing you agree to our{" "}
            <a href="/terms" className="underline hover:text-snow">
              Terms
            </a>{" "}
            and{" "}
            <a href="/privacy" className="underline hover:text-snow">
              Privacy Policy
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
