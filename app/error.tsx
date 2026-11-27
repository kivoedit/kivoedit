"use client";
import Link from "next/link";
import { useEffect } from "react";
import { LogoMark } from "@/components/art";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 text-center text-snow">
      <div aria-hidden className="beam pointer-events-none absolute inset-x-0 top-0 -z-10 h-[640px]" />
      <Link href="/" aria-label="KivoEdit home" className="anim-header absolute left-1/2 top-[var(--nav-pad)] z-10 grid size-12 -translate-x-1/2 place-items-center rounded-full bg-white shadow-nav">
        <LogoMark className="size-[72%]" />
      </Link>
      <p aria-hidden className="font-pixel anim mb-6 text-[clamp(56px,9vw,112px)] leading-none text-snow/10">Error</p>
      <h1 className="anim text-[clamp(36px,5vw,60px)] font-medium leading-[1.05] tracking-[-0.035em]">
        Something <span className="accent">glitched.</span>
      </h1>
      <p className="anim mt-4 max-w-md text-[17px] text-fog" style={{ ["--d" as string]: "120ms" }}>
        That one&apos;s on us. Try again: your videos and uploads are safe.
        {error.digest && <span className="mt-2 block font-mono text-xs text-faint">Reference: {error.digest}</span>}
      </p>
      <div className="anim mt-8 flex flex-wrap justify-center gap-3" style={{ ["--d" as string]: "220ms" }}>
        <button type="button" onClick={reset} className="btn btn-primary btn-md">
          Try again
        </button>
        <Link href="/" className="btn btn-white btn-md">
          Go home
        </Link>
      </div>
    </main>
  );
}
