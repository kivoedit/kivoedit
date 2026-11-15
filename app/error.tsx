"use client";
import { useEffect } from "react";
import { Logo } from "@/components/art";
import { Button, ButtonLink } from "@/components/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="aurora-night grain relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 text-center text-snow">
      <div className="absolute top-6 left-6 z-10">
        <Logo dark />
      </div>
      <h1 className="relative z-10 text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">Something glitched.</h1>
      <p className="relative z-10 mt-3 max-w-md text-fog">
        That one&apos;s on us. Try again — your videos and uploads are safe.
        {error.digest && <span className="mt-2 block font-mono text-xs text-fog">Reference: {error.digest}</span>}
      </p>
      <div className="relative z-10 mt-8 flex flex-wrap justify-center gap-3">
        <Button size="lg" onClick={reset}>
          Try again
        </Button>
        <ButtonLink href="/" size="lg" variant="outline-dark">
          Go home
        </ButtonLink>
      </div>
    </main>
  );
}
