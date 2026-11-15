import type { Metadata } from "next";
import { Logo } from "@/components/art";
import { ButtonLink } from "@/components/ui";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="aurora-night grain relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 text-center text-snow">
      <div className="absolute top-6 left-6 z-10">
        <Logo dark />
      </div>
      <p className="relative z-10 font-poster text-[clamp(120px,26vw,300px)] leading-none tracking-tight text-volt [text-shadow:0_20px_80px_rgb(190_206_22/0.35)]">404</p>
      <h1 className="relative z-10 mt-2 text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">This shot got cut.</h1>
      <p className="relative z-10 mt-3 max-w-md text-fog">The page you&apos;re looking for doesn&apos;t exist or was moved.</p>
      <div className="relative z-10 mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/" size="lg">
          Back to Volt
        </ButtonLink>
        <ButtonLink href="/app" size="lg" variant="outline-dark">
          Open the editor
        </ButtonLink>
      </div>
    </main>
  );
}
