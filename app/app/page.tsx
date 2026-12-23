import type { Metadata } from "next";
import Link from "next/link";
import { Kivo } from "@/components/brand/Kivo";
import { IconArrowRight } from "@/components/icons";
import { requireSession } from "@/lib/page-auth";

export const metadata: Metadata = { title: "Studio" };

/**
 * Studio home: the all-in-one tools, inside the main KivoEdit Studio shell.
 * Video editing is hidden from studio UI (routes/code stay alive, nothing deleted).
 */
const TOOLS = [
  { href: "/app/caption-ai", name: "Caption AI", character: "cap" as const, tagline: "Type a topic. Get captions that fit it.", blurb: "8 captions, title ideas and hashtags, tone matched to your topic." },
  { href: "/app/scriptwriter", name: "AI Scriptwriter", character: "kivo" as const, tagline: "Type an idea. Get a full script.", blurb: "Hook to CTA, line by line, for Shorts or long video." },
  { href: "/app/title-generator", name: "Title Generator", character: "hue" as const, tagline: "Titles scored for clicks.", blurb: "10 titles scored for click potential, plus thumbnail text." },
  { href: "/app/viral-check", name: "Viral Check", character: "beat" as const, tagline: "Will it pop? Check before you post.", blurb: "Hook, retention and CTA scores, weak points and rewrites." },
];

export default async function AppHome() {
  const session = await requireSession("/app");
  const first = (session.user.name || "").trim().split(" ")[0];
  return (
    <section className="mx-auto w-full max-w-[980px] px-4 pb-20 pt-10 sm:pt-14">
      <div className="text-center">
        <div className="flex items-end justify-center gap-1 sm:gap-2">
          {(["snip", "cap", "kivo", "beat", "hue"] as const).map((c) => (
            <Kivo key={c} character={c} size={c === "kivo" ? 92 : 68} eager label={`KivoEdit crew member ${c}`} />
          ))}
        </div>
        <h1 className="mx-auto mt-6 max-w-3xl font-display text-[clamp(34px,5vw,54px)] font-bold leading-[1.02] tracking-[-0.035em] text-snow">
          {first ? `Hi ${first}. ` : ""}Every tool your next video needs.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-[16px] leading-relaxed text-fog">
          Captions, scripts, titles and a viral check — all inside KivoEdit Studio, included with Creator and Pro.
        </p>
      </div>
      <div className="mt-10 grid gap-5 sm:grid-cols-2">
        {TOOLS.map((t) => (
          <Link key={t.href} href={t.href} className="card group relative overflow-hidden px-6 py-7 text-left transition hover:-translate-y-0.5 sm:px-8">
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow text-volt-deep">{t.name}</p>
                <h2 className="mt-2 font-display text-[clamp(22px,3vw,30px)] font-bold leading-tight tracking-[-0.03em] text-snow">{t.tagline}</h2>
              </div>
              <Kivo character={t.character} size={68} label={t.name} />
            </div>
            <p className="relative mt-3 max-w-md text-[15px] leading-relaxed text-fog">{t.blurb}</p>
            <span className="relative mt-5 inline-flex items-center gap-1.5 text-[14px] font-semibold text-volt">
              Open in Studio <IconArrowRight className="size-4 transition group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
