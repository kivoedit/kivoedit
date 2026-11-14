import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo, StylePoster } from "@/components/art";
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
    <div className="aurora-night grain relative flex min-h-dvh flex-col overflow-hidden text-snow">
      <div className="pointer-events-none absolute inset-0 hidden items-center justify-between px-[4vw] lg:flex" aria-hidden>
        <div className="flex flex-col gap-5 opacity-60">
          <StylePoster vibe="hype" showLabel={false} className="w-40 animate-float [--r:-6deg]" />
          <StylePoster vibe="aesthetic" showLabel={false} className="ml-16 w-36 animate-float [--r:4deg] [animation-delay:-2s]" />
        </div>
        <div className="flex flex-col items-end gap-5 opacity-60">
          <StylePoster vibe="talking" showLabel={false} className="w-40 animate-float [--r:5deg] [animation-delay:-1s]" />
          <StylePoster vibe="vlog" showLabel={false} className="mr-16 w-36 animate-float [--r:-4deg] [animation-delay:-3s]" />
        </div>
      </div>
      <div className="relative z-[2] px-6 py-6">
        <Logo dark />
      </div>
      <div className="relative z-[2] flex flex-1 items-center justify-center px-5 pb-16">
        <div className="w-full max-w-[400px] rounded-[28px] border border-edge-2 bg-night-2/85 p-8 shadow-[0_40px_120px_-30px_rgb(0_0_0/0.9)] backdrop-blur-xl">
          <h1 className="text-center text-4xl font-semibold tracking-[-0.04em]">Welcome to Volt</h1>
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
