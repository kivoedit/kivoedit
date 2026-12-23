import Link from "next/link";
import { Kivo } from "@/components/brand/Kivo";
import { CreatorTool } from "@/components/creator-tools/CreatorTool";
import { IconArrowRight, IconCheck, IconSpark } from "@/components/icons";
import { Footer } from "@/components/marketing/Footer";
import { Nav } from "@/components/marketing/Nav";
import { getSession } from "@/lib/api";
import { creatorToolAccess } from "@/lib/creator-tools";
import { CREATOR_TOOLS, type CreatorToolId } from "@/lib/creator-tools-shared";
import { PLANS, TRIAL, TRIAL_CTA, TRIAL_HREF } from "@/lib/plans";

/**
 * Shared page shell for Creator Tools — built in the KivoEdit homepage's own design language
 * (docs/DESIGN.md): floating nav, mascot hero with eyebrow pill and heavy navy headline,
 * hero-prompt tool card, then the homepage's organized sections — how-it-works step cards,
 * crew cross-links, FAQ card and the final crew CTA — above the standard footer.
 * Standalone pages, Creator+Pro/admin; dynamic — never under app/(marketing).
 */
const PAGE: Record<CreatorToolId, {
  character: "kivo" | "cap" | "beat";
  characterLabel: string;
  headline: [string, string];
  chips: string[];
  steps: Array<[string, string]>;
  faq: Array<[string, string]>;
}> = {
  scriptwriter: {
    character: "kivo",
    characterLabel: "Kivo, who directs your edit",
    headline: ["Type an idea.", "Get a full script."],
    chips: ["Hook in 2 seconds", "Pattern interrupts", "Loop + CTA"],
    steps: [
      ["Type the idea", "One line is enough — a topic, a story, a half-formed thought. Pick Short / Reel or long video."],
      ["Kivo writes the script", "Hook, beats, pattern interrupts, payoff and call to action, in the tone your topic needs."],
      ["Shoot it", "Copy any line straight into your shoot, then run Viral Check before you post."],
    ],
    faq: [
      ["Is AI Scriptwriter included in my plan?", "Yes — it is included with Creator and Pro, with no separate price. Agent and unpaid accounts see the upgrade card above."],
      ["How many scripts can I generate?", "Creator Tools share one monthly pool: 300 generations a month on Creator, 1,000 on Pro."],
      ["Does the tone adapt to my topic?", "Yes. Funny, serious, emotional or educational — the script is written in the tone the idea calls for."],
    ],
  },
  "title-generator": {
    character: "cap",
    characterLabel: "Cap, KivoEdit's captions character",
    headline: ["Titles scored", "for clicks."],
    chips: ["10 options", "Click scores", "Thumbnail text"],
    steps: [
      ["Describe the video", "Paste the topic, the hook or what actually happens in the video."],
      ["Get 10 scored titles", "Every option is scored for click potential, with the reason why it works."],
      ["Pick the strongest", "Copy the winner — thumbnail text ideas come with it, ready to post."],
    ],
    faq: [
      ["Is Title Generator included in my plan?", "Yes — it is included with Creator and Pro, with no separate price. Agent and unpaid accounts see the upgrade card above."],
      ["How many titles can I generate?", "Creator Tools share one monthly pool: 300 generations a month on Creator, 1,000 on Pro."],
      ["What does the click score mean?", "A 0-100 read on curiosity, clarity and search fit — a strong guide for picking, not a guarantee."],
    ],
  },
  "viral-check": {
    character: "beat",
    characterLabel: "Beat, who cuts to the music",
    headline: ["Will it pop?", "Check before you post."],
    chips: ["Hook score", "Retention read", "Hook rewrites"],
    steps: [
      ["Paste your idea or script", "A hook, a title, an outline or the full script — whatever you have."],
      ["Get the scores", "Hook, title, retention and CTA, each scored, with the weak points named."],
      ["Fix it before posting", "Hook rewrites and a short action plan tell you exactly what to change first."],
    ],
    faq: [
      ["Is Viral Check included in my plan?", "Yes — it is included with Creator and Pro, with no separate price. Agent and unpaid accounts see the upgrade card above."],
      ["How many checks can I run?", "Creator Tools share one monthly pool: 300 generations a month on Creator, 1,000 on Pro."],
      ["How accurate is the score?", "It reads your hook and structure the way a viewer scrolling past would. A strong guide, not a guarantee of views."],
    ],
  },
};

export async function ToolPage({ tool, included }: { tool: CreatorToolId; included: string[] }) {
  const meta = CREATOR_TOOLS.find((t) => t.id === tool)!;
  const page = PAGE[tool];
  const session = await getSession();
  const access = session ? await creatorToolAccess(session.user.id, session.user.email) : null;
  const others = CREATOR_TOOLS.filter((t) => t.id !== tool);
  return (
    <div className="relative text-snow">
      <a href="#main" className="skip-link">Skip to main content</a>
      <Nav />
      <main id="main" tabIndex={-1} className="outline-none">
        <section className="relative overflow-hidden px-4 pb-16 pt-10 sm:pt-16">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px] bg-[radial-gradient(760px_380px_at_50%_-80px,rgb(52_97_209/0.16),transparent_70%)]" />
          <div className="mx-auto max-w-[1180px] text-center">
            <div className="relative mx-auto w-fit">
              <Kivo character={page.character} size={104} eager label={page.characterLabel} />
              {page.chips.map((chip, i) => (
                <span key={chip} aria-hidden
                  className={`absolute hidden whitespace-nowrap rounded-full border border-edge bg-white px-3 py-1.5 text-[12.5px] font-semibold text-fog shadow-soft sm:block ${
                    i === 0 ? "-left-44 top-3 -rotate-3" : i === 1 ? "-right-48 top-9 rotate-2" : "-left-40 bottom-1 rotate-2"
                  }`}>
                  {chip}
                </span>
              ))}
            </div>
            <p className="eyebrow mt-5 inline-flex items-center gap-2 rounded-full border border-edge bg-white px-3.5 py-2 text-volt-deep shadow-[0_1px_2px_rgb(21_26_58/0.05)]">
              <IconSpark className="size-4" /> {meta.name} · a separate KivoEdit tool
            </p>
            <h1 className="mx-auto mt-5 max-w-3xl font-display text-[clamp(40px,6.4vw,68px)] font-bold leading-[1.02] tracking-[-0.035em]">
              {page.headline[0]}
              <br />
              <span className="text-volt">{page.headline[1]}</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-fog">{meta.blurb} Included with Creator and Pro.</p>
          </div>
          <div className="mt-10">
            {access?.allowed ? (
              <CreatorTool tool={tool} name={meta.name} admin={access.admin} remaining={access.remaining} />
            ) : (
              <div className="card mx-auto w-full max-w-[880px] px-6 py-8 sm:px-10">
                <div className="grid items-center gap-8 md:grid-cols-[1.2fr_1fr]">
                  <div>
                    <span className="inline-flex rounded-full bg-hot px-3 py-1 text-[12px] font-bold uppercase tracking-[0.06em] text-white">
                      ${TRIAL.price} trial · {TRIAL.days} days of {PLANS[TRIAL.plan].name}
                    </span>
                    <h2 className="mt-4 font-display text-[28px] font-bold tracking-[-0.02em]">
                      {session ? `${meta.name} is included with Creator and Pro` : `Sign in, then ${meta.name} is included with Creator and Pro`}
                    </h2>
                    <p className="mt-3 text-[15px] leading-relaxed text-fog">
                      No separate price — included with Creator ${PLANS.creator.usd.monthly}/month and Pro ${PLANS.pro.usd.monthly}/month,
                      or start with the ${TRIAL.price} trial ({TRIAL.days} days of {PLANS[TRIAL.plan].name}).
                    </p>
                    <ul className="mt-5 space-y-2.5">
                      {included.map((line) => (
                        <li key={line} className="flex gap-2.5 text-[14.5px] text-fog">
                          <IconCheck className="mt-0.5 size-4 shrink-0 text-volt" /> {line}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="panel px-6 py-6 text-center">
                    {session ? (
                      <>
                        <Link href="/app/billing" className="btn btn-primary btn-lg w-full">See plans &amp; billing <IconArrowRight className="size-4" /></Link>
                        <Link href="/pricing" className="btn btn-white btn-md mt-3 w-full">Compare plans</Link>
                      </>
                    ) : (
                      <>
                        <Link href={TRIAL_HREF} className="btn btn-primary btn-lg w-full">{TRIAL_CTA} <IconArrowRight className="size-4" /></Link>
                        <Link href={`/login?next=${encodeURIComponent(meta.path)}`} className="btn btn-white btn-md mt-3 w-full">Sign in</Link>
                        <p className="mt-4 text-[13px] leading-relaxed text-faint">
                          ${TRIAL.price} for {TRIAL.days} days, then ${PLANS[TRIAL.plan].usd.monthly}/month unless you cancel. Checkout by Whop.
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
          <p className="mt-8 text-center text-[13.5px] font-medium text-faint">
            Included with Creator &amp; Pro · 300 / 1,000 generations a month · Cancel in one click
          </p>
        </section>

        <section className="px-4 py-16 sm:py-20">
          <div className="mx-auto max-w-[1180px]">
            <h2 className="text-center font-display text-[clamp(30px,4.4vw,44px)] font-bold tracking-[-0.03em]">How it works in 3 steps</h2>
            <p className="mx-auto mt-3 max-w-xl text-center text-[16px] leading-relaxed text-fog">
              No blank page, no guesswork. You bring the idea; {meta.name} does the writing.
            </p>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {page.steps.map(([title, body], i) => (
                <article key={title} className="card card-hover px-6 py-6">
                  <span className="flex size-10 items-center justify-center rounded-full bg-volt font-display text-[16px] font-bold text-white">{i + 1}</span>
                  <h3 className="mt-4 font-display text-[19px] font-bold tracking-[-0.02em]">{title}</h3>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-fog">{body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 pb-16 sm:pb-20">
          <div className="panel mx-auto max-w-[1180px] px-6 py-10 sm:px-10">
            <h2 className="font-display text-[clamp(26px,3.6vw,36px)] font-bold tracking-[-0.03em]">More from the crew</h2>
            <p className="mt-2 max-w-xl text-[15.5px] leading-relaxed text-fog">
              Every KivoEdit tool is separate from the editor — and every one is included with Creator and Pro.
            </p>
            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              <Link href="/caption-ai" className="card card-hover px-5 py-5">
                <Kivo character="cap" size={52} label="Cap" />
                <h3 className="mt-3 font-display text-[17px] font-bold">Caption AI</h3>
                <p className="mt-1 text-[14px] leading-relaxed text-fog">Type a topic. Get captions that fit it.</p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-semibold text-volt">Open Caption AI <IconArrowRight className="size-4" /></span>
              </Link>
              {others.map((t) => (
                <Link key={t.id} href={t.path} className="card card-hover px-5 py-5">
                  <Kivo character={PAGE[t.id].character} size={52} label={t.name} />
                  <h3 className="mt-3 font-display text-[17px] font-bold">{t.name}</h3>
                  <p className="mt-1 text-[14px] leading-relaxed text-fog">{t.tagline}</p>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-semibold text-volt">Open {t.name} <IconArrowRight className="size-4" /></span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 pb-16 sm:pb-20">
          <div className="mx-auto max-w-[880px]">
            <h2 className="text-center font-display text-[clamp(28px,4vw,40px)] font-bold tracking-[-0.03em]">Got questions? We&apos;ve got answers.</h2>
            <div className="card mt-8 divide-y divide-edge px-6 sm:px-8">
              {page.faq.map(([q, a]) => (
                <div key={q} className="py-5">
                  <h3 className="font-display text-[16.5px] font-bold">{q}</h3>
                  <p className="mt-1.5 text-[14.5px] leading-relaxed text-fog">{a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 pb-20">
          <div className="relative mx-auto max-w-[1180px] overflow-hidden rounded-[28px] bg-deep px-6 py-14 text-center text-white sm:px-10">
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(560px_220px_at_50%_-60px,rgb(52_97_209/0.55),transparent_70%)]" />
            <div className="relative flex items-end justify-center gap-3 sm:gap-5">
              {(["snip", "cap", "kivo", "beat", "hue"] as const).map((c) => (
                <Kivo key={c} character={c} size={c === "kivo" ? 84 : 64} label={c} />
              ))}
            </div>
            <h2 className="relative mt-6 font-display text-[clamp(30px,4.6vw,46px)] font-bold tracking-[-0.03em]">Your crew is ready when you are.</h2>
            <p className="relative mx-auto mt-3 max-w-xl text-[16px] leading-relaxed text-white/75">
              {meta.name}, Caption AI and every creator tool — ${TRIAL.price} for {TRIAL.days} days of {PLANS[TRIAL.plan].name}, then ${PLANS[TRIAL.plan].usd.monthly}/month. Cancel anytime.
            </p>
            <Link href={TRIAL_HREF} className="btn btn-primary btn-lg relative mt-7">{TRIAL_CTA} <IconArrowRight className="size-4" /></Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
