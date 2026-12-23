import Link from "next/link";
import { Kivo } from "@/components/brand/Kivo";
import { CaptionAiTool } from "@/components/caption-ai/CaptionAiTool";
import { CreatorTool } from "@/components/creator-tools/CreatorTool";
import { IconArrowRight, IconCheck } from "@/components/icons";
import { getSession } from "@/lib/api";
import { captionAiAccess } from "@/lib/caption-ai";
import { creatorToolAccess } from "@/lib/creator-tools";
import { PLANS, TRIAL } from "@/lib/plans";

/**
 * A tool INSIDE the main KivoEdit Studio shell (app/app/layout.tsx renders Shell).
 * Studio clicks never leave to marketing pages: same tool components/APIs/gating as the
 * public pages, paywall links stay in-studio (/app/billing). Marketing pages remain
 * for SEO/paywall only. Video editing is hidden from studio UI; its code stays alive.
 */
const TOOLS = {
  "caption-ai": {
    name: "Caption AI",
    character: "cap" as const,
    headline: "Type a topic. Get captions that fit it.",
    blurb: "Eight captions, title ideas and hashtags, tone matched to your topic.",
    included: ["8 ready-to-post captions", "6 title & topic ideas", "12 hashtags", "Tone matched automatically"],
  },
  scriptwriter: {
    name: "AI Scriptwriter",
    character: "kivo" as const,
    headline: "Type an idea. Get a full script.",
    blurb: "Hook, pattern interrupts, payoff and call to action, line by line.",
    included: ["Complete hook-to-CTA script", "Short/Reel and long formats", "Tone matched to your topic"],
  },
  "title-generator": {
    name: "Title Generator",
    character: "hue" as const,
    headline: "Titles scored for clicks.",
    blurb: "Ten title options scored for click potential, plus thumbnail text.",
    included: ["10 scored titles", "Reason for every score", "Thumbnail text ideas"],
  },
  "viral-check": {
    name: "Viral Check",
    character: "beat" as const,
    headline: "Will it pop? Check before you post.",
    blurb: "Hook, title, retention and CTA scores, weak points and rewrites.",
    included: ["Hook / retention / CTA scores", "Weak points named", "Hook rewrites + action plan"],
  },
} as const;

export type StudioToolId = keyof typeof TOOLS;

export async function StudioTool({ tool }: { tool: StudioToolId }) {
  const meta = TOOLS[tool];
  const session = await getSession();
  const access = session
    ? tool === "caption-ai"
      ? await captionAiAccess(session.user.id, session.user.email)
      : await creatorToolAccess(session.user.id, session.user.email)
    : null;
  return (
    <section className="mx-auto w-full max-w-[980px] px-4 pb-20 pt-10 sm:pt-14">
      <div className="text-center">
        <div className="flex justify-center">
          <Kivo character={meta.character} size={84} eager label={`${meta.name} character`} />
        </div>
        <p className="eyebrow mt-4 inline-flex items-center gap-2 rounded-full border border-edge bg-white px-3.5 py-2 text-volt-deep">
          {meta.name} · inside KivoEdit Studio
        </p>
        <h1 className="mx-auto mt-5 max-w-3xl font-display text-[clamp(34px,5vw,54px)] font-bold leading-[1.02] tracking-[-0.035em] text-snow">{meta.headline}</h1>
        <p className="mx-auto mt-4 max-w-2xl text-[16px] leading-relaxed text-fog">{meta.blurb} Included with Creator and Pro.</p>
      </div>
      <div className="mt-10">
        {access?.allowed ? (
          tool === "caption-ai" ? (
            <CaptionAiTool admin={access.admin} remaining={access.remaining} />
          ) : (
            <CreatorTool tool={tool} name={meta.name} admin={access.admin} remaining={access.remaining} />
          )
        ) : (
          <div className="card mx-auto w-full max-w-[880px] px-6 py-8 sm:px-10">
            <div className="grid items-center gap-8 md:grid-cols-[1.2fr_1fr]">
              <div>
                <h2 className="font-display text-[28px] font-bold tracking-[-0.02em] text-snow">{meta.name} is included with Creator and Pro</h2>
                <p className="mt-3 text-[15px] leading-relaxed text-fog">
                  No separate {meta.name} price. Creator ${PLANS.creator.usd.monthly}/month, Pro ${PLANS.pro.usd.monthly}/month, or the ${TRIAL.price} trial (
                  {TRIAL.days} days of {PLANS[TRIAL.plan].name}).
                </p>
                <ul className="mt-5 space-y-2.5">
                  {meta.included.map((line) => (
                    <li key={line} className="flex gap-2.5 text-[14.5px] text-fog">
                      <IconCheck className="mt-0.5 size-4 shrink-0 text-volt" /> {line}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="panel px-6 py-6 text-center">
                <Link href="/app/billing" className="btn btn-primary btn-lg w-full">
                  See plans &amp; billing <IconArrowRight className="size-4" />
                </Link>
                <p className="mt-4 text-[13px] leading-relaxed text-faint">You stay inside KivoEdit Studio. Checkout by Whop.</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
