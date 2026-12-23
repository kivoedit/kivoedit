import Link from "next/link";
import { Kivo } from "@/components/brand/Kivo";
import { IconArrowRight, IconCheck, IconSpark } from "@/components/icons";
import { TRIAL_CTA, TRIAL_HREF } from "@/lib/plans";

/**
 * All-in-one pivot homepage sections (2026-12-24): KivoEdit's main product is now the
 * creator-tools studio — Caption AI, AI Scriptwriter, Title Generator, Viral Check.
 * The AI editor is hidden from the homepage/nav/main messaging (routes and code stay
 * alive, nothing deleted) and returns later. Signature design system only: floating
 * nav, mascot hero, eyebrow pill, heavy navy headline, organized sections, crew CTA.
 */
export const TOOLS = [
  {
    href: "/caption-ai",
    name: "Caption AI",
    character: "cap" as const,
    label: "Cap, KivoEdit's captions character",
    tagline: "Type a topic. Get captions that fit it.",
    blurb: "Eight ready-to-post captions, six title ideas and twelve hashtags — tone matched to your topic automatically.",
    chips: ["8 captions", "Title ideas", "Hashtags"],
  },
  {
    href: "/scriptwriter",
    name: "AI Scriptwriter",
    character: "kivo" as const,
    label: "Kivo, who directs your edit",
    tagline: "Type an idea. Get a full script.",
    blurb: "Hook, pattern interrupts, payoff and call to action — a complete Shorts or long-form script, line by line.",
    chips: ["Hook in 2 seconds", "Pattern interrupts", "Loop + CTA"],
  },
  {
    href: "/title-generator",
    name: "Title Generator",
    character: "hue" as const,
    label: "Hue, KivoEdit's colour character",
    tagline: "Titles scored for clicks.",
    blurb: "Ten title options for your video, each scored for click potential with the reason why — plus thumbnail text.",
    chips: ["10 options", "Click scores", "Thumbnail text"],
  },
  {
    href: "/viral-check",
    name: "Viral Check",
    character: "beat" as const,
    label: "Beat, who cuts to the music",
    tagline: "Will it pop? Check before you post.",
    blurb: "Scores for hook, title, retention and CTA, the weak points named, hook rewrites and an action plan.",
    chips: ["Hook score", "Retention read", "Hook rewrites"],
  },
];

export function ToolsHero() {
  return (
    <section className="relative overflow-hidden px-4 pb-14 pt-10 sm:pt-16">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[620px] bg-[radial-gradient(820px_420px_at_50%_-90px,rgb(52_97_209/0.16),transparent_70%)]" />
      <div className="mx-auto max-w-[1180px] text-center">
        <div className="relative mx-auto flex w-fit items-end gap-1 sm:gap-2">
          {(["snip", "cap", "kivo", "beat", "hue"] as const).map((c) => (
            <Kivo key={c} character={c} size={c === "kivo" ? 104 : 76} eager label={`KivoEdit crew member ${c}`} />
          ))}
          <span aria-hidden className="absolute -left-40 top-4 hidden -rotate-3 whitespace-nowrap rounded-full border border-edge bg-white px-3 py-1.5 text-[12.5px] font-semibold text-fog shadow-soft lg:block">Captions that fit</span>
          <span aria-hidden className="absolute -right-44 top-10 hidden rotate-2 whitespace-nowrap rounded-full border border-edge bg-white px-3 py-1.5 text-[12.5px] font-semibold text-fog shadow-soft lg:block">Scripts in seconds</span>
          <span aria-hidden className="absolute -left-36 bottom-0 hidden rotate-2 whitespace-nowrap rounded-full border border-edge bg-white px-3 py-1.5 text-[12.5px] font-semibold text-fog shadow-soft lg:block">Titles that get clicked</span>
          <span aria-hidden className="absolute -right-40 bottom-2 hidden -rotate-2 whitespace-nowrap rounded-full border border-edge bg-white px-3 py-1.5 text-[12.5px] font-semibold text-fog shadow-soft lg:block">Check before you post</span>
        </div>
        <p className="eyebrow mt-6 inline-flex items-center gap-2 rounded-full border border-edge bg-white px-3.5 py-2 text-volt-deep shadow-[0_1px_2px_rgb(21_26_58/0.05)]">
          <IconSpark className="size-4" /> KivoEdit · the all-in-one AI studio for creators
        </p>
        <h1 className="mx-auto mt-5 max-w-3xl font-display text-[clamp(42px,6.6vw,72px)] font-bold leading-[1.02] tracking-[-0.035em] text-snow">
          Every tool your next video needs.
          <br />
          <span className="text-volt">One studio. One plan.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-fog">
          Captions, scripts, titles and a viral check before you post — the crew writes, scores and sharpens
          your idea so you can shoot and publish faster. Included with Creator and Pro, no separate prices.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href={TRIAL_HREF} className="btn btn-primary">
            {TRIAL_CTA} <IconArrowRight className="size-4" />
          </Link>
          <Link href="/tools" className="btn btn-white">
            Explore the tools
          </Link>
        </div>
        <p className="mt-4 text-[13.5px] font-medium text-faint">Creator 300 generations/month · Pro 1,000 · cancel any time</p>
      </div>
    </section>
  );
}

export function ToolCards() {
  return (
    <section id="tools" aria-labelledby="tools-h" className="scroll-mt-28 px-4 pb-20 sm:pb-24">
      <div className="mx-auto max-w-[1180px]">
        <div className="grid gap-5 sm:grid-cols-2">
          {TOOLS.map((t) => (
            <Link key={t.href} href={t.href} className="card group relative overflow-hidden px-6 py-7 text-left transition hover:-translate-y-0.5 sm:px-8">
              <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-44 rounded-full bg-[radial-gradient(circle,rgb(52_97_209/0.14),transparent_70%)]" />
              <div className="relative flex items-start justify-between gap-4">
                <div>
                  <p className="eyebrow text-volt-deep">{t.name}</p>
                  <h2 className="mt-2 font-display text-[clamp(24px,3vw,32px)] font-bold leading-tight tracking-[-0.03em] text-snow">{t.tagline}</h2>
                </div>
                <Kivo character={t.character} size={72} label={t.label} />
              </div>
              <p className="relative mt-3 max-w-md text-[15px] leading-relaxed text-fog">{t.blurb}</p>
              <div className="relative mt-5 flex flex-wrap items-center gap-2">
                {t.chips.map((chip) => (
                  <span key={chip} className="rounded-full border border-edge bg-white px-3 py-1.5 text-[12.5px] font-semibold text-fog">{chip}</span>
                ))}
                <span className="ml-auto inline-flex items-center gap-1.5 text-[14px] font-semibold text-volt">
                  Open tool <IconArrowRight className="size-4 transition group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

const STEPS: Array<[string, string]> = [
  ["Start with the idea", "One line is enough — a topic, a story, a half-formed thought. The Scriptwriter turns it into a hook-to-CTA script."],
  ["Sharpen it before you shoot", "Viral Check scores the hook and structure, Title Generator finds the title people actually click."],
  ["Post with captions that fit", "Caption AI writes the caption, title ideas and hashtags in the tone your topic needs. Done — publish."],
];

export function ToolsSteps() {
  return (
    <section id="how" aria-labelledby="how-h" className="scroll-mt-28 border-t border-edge bg-surface px-4 py-20 sm:py-24">
      <div className="mx-auto max-w-[1180px]">
        <p className="eyebrow text-center text-volt-deep">How it works</p>
        <h2 id="how-h" className="mt-3 text-center font-display text-[clamp(30px,4.4vw,46px)] font-bold tracking-[-0.03em] text-snow">
          Idea to post, <span className="text-volt">one crew.</span>
        </h2>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {STEPS.map(([title, body], i) => (
            <div key={title} className="card px-6 py-7">
              <span className="inline-flex size-9 items-center justify-center rounded-full bg-volt font-display text-[15px] font-bold text-white">{i + 1}</span>
              <h3 className="mt-4 font-display text-[20px] font-bold tracking-[-0.02em] text-snow">{title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-fog">{body}</p>
            </div>
          ))}
        </div>
        <ul className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[14px] font-medium text-fog">
          {["Tone matched to your topic", "Copy anything in one click", "New tools added step by step", "One plan covers every tool"].map((line) => (
            <li key={line} className="inline-flex items-center gap-1.5">
              <IconCheck className="size-4 text-volt" /> {line}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const FAQ: Array<[string, string]> = [
  ["What is KivoEdit now?", "An all-in-one AI studio for creators: Caption AI, AI Scriptwriter, Title Generator and Viral Check in one place, on one plan. More tools are added step by step."],
  ["Are the tools included in my plan?", "Yes — every tool is included with Creator and Pro, with no separate prices. Creator includes 300 generations a month, Pro includes 1,000, shared across the tools."],
  ["Does the tone adapt to my topic?", "Yes. Funny, serious, emotional or educational — captions and scripts are written in the tone your idea calls for, not one fixed style."],
  ["Can I cancel any time?", "Yes. Cancel in one click and keep access until the end of your billing period. The $1 trial can be cancelled inside its 3 days with no further charge."],
];

export function ToolsFaq() {
  return (
    <div className="grid gap-4">
      {FAQ.map(([q, a]) => (
        <div key={q} className="card px-6 py-5 text-left">
          <h3 className="font-display text-[17px] font-bold tracking-[-0.02em] text-snow">{q}</h3>
          <p className="mt-1.5 text-[15px] leading-relaxed text-fog">{a}</p>
        </div>
      ))}
    </div>
  );
}

export function ToolsFinalCta() {
  return (
    <section className="px-4 pb-20 sm:pb-24">
      <div className="relative mx-auto max-w-[1180px] overflow-hidden rounded-[28px] bg-snow px-6 py-14 text-center sm:px-10">
        <div className="relative flex items-end justify-center gap-1 sm:gap-2">
          {(["snip", "cap", "kivo", "beat", "hue"] as const).map((c) => (
            <Kivo key={c} character={c} size={c === "kivo" ? 88 : 64} label={`KivoEdit crew member ${c}`} />
          ))}
        </div>
        <h2 className="relative mt-6 font-display text-[clamp(30px,4.6vw,46px)] font-bold tracking-[-0.03em] text-white">Your crew is ready when you are.</h2>
        <p className="relative mx-auto mt-3 max-w-xl text-[16px] leading-relaxed text-white/70">
          Start with the $1 trial and use every tool — captions, scripts, titles and viral checks.
        </p>
        <Link href={TRIAL_HREF} className="btn btn-primary relative mt-8">
          {TRIAL_CTA} <IconArrowRight className="size-4" />
        </Link>
      </div>
    </section>
  );
}
