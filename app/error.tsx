"use client";
import Link from "next/link";
import { useEffect } from "react";
import { LogoMark } from "@/components/art";
import { Kivo } from "@/components/brand/Kivo";
import { IconArrowRight } from "@/components/icons";

/**
 * Something broke while rendering a page: Kivo, flustered, on the knit panel, with Try again (re-renders the part that
 * failed) and a way home. The error's reference shows so support can find it in the logs.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="flex min-h-dvh flex-col bg-white text-snow">
      <header className="px-4 py-4 sm:px-6">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2" aria-label="KivoEdit home">
          <LogoMark className="size-8" />
          <span className="text-[20px] font-extrabold tracking-[-0.04em]">KivoEdit</span>
        </Link>
      </header>
      <main className="flex flex-1 flex-col px-3 pb-3 sm:px-4 sm:pb-4">
        <div className="nf-panel knit text-center">
          <div className="anim">
            <Kivo mood="oops" nap={false} eager size="clamp(110px, 18vh, 160px)" label="Kivo, flustered" />
          </div>
          <h1 className="anim mt-6 font-display text-[clamp(34px,5vw,60px)] font-extrabold leading-[1.04] tracking-[-0.04em]" style={{ ["--d" as string]: "80ms" }}>
            Something glitched.
          </h1>
          <p className="anim mx-auto mt-4 max-w-md text-[17px] leading-[1.6] text-fog" style={{ ["--d" as string]: "140ms" }}>
            That one&apos;s on us. Try again: your videos and uploads are safe.
          </p>
          {error.digest && (
            <p className="anim mt-3 font-mono text-xs text-faint" style={{ ["--d" as string]: "180ms" }}>
              Reference: {error.digest}
            </p>
          )}
          <div className="anim mt-8 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row" style={{ ["--d" as string]: "220ms" }}>
            <button type="button" onClick={reset} className="btn btn-primary btn-lg w-full sm:w-auto">
              Try again
            </button>
            <Link href="/" className="btn btn-white btn-lg w-full sm:w-auto">
              <IconArrowRight className="size-4 rotate-180" /> Back to home
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
