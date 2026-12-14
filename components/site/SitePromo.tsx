import Link from "next/link";
import type { ReactNode } from "react";
import { PLANS, TRIAL } from "@/lib/plans";
import type { Offer } from "@/lib/offer";
import { PRO_STYLES } from "@/lib/styles";

/** Small white glyphs for the black tags. */
const Bolt = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-3 shrink-0">
    <path fill="currentColor" d="M13.5 2 4 13.6h6.3L9 22l10-12.3h-6.4L13.5 2Z" />
  </svg>
);
const Gift = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 11h16v10H4zM2.5 7h19v4h-19zM12 7v14M12 7S10.5 3 8 3a2 2 0 0 0 0 4h4ZM12 7s1.5-4 4-4a2 2 0 0 1 0 4h-4Z" />
  </svg>
);
const Check = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="m4.5 12.5 4.8 4.8L19.5 7" />
  </svg>
);
/** The four-point sparkle between items. */
const Spark = ({ delay }: { delay: number }) => (
  <svg viewBox="0 0 24 24" aria-hidden className="promo-spark size-3.5 shrink-0 text-white" style={{ animationDelay: `${delay}s` }}>
    <path fill="currentColor" d="M12 0c.6 6.4 5.6 11.4 12 12-6.4.6-11.4 5.6-12 12-.6-6.4-5.6-11.4-12-12C6.4 11.4 11.4 6.4 12 0Z" />
  </svg>
);

/**
 * The pink announcement bar above the nav: sliding stripes, a light sweeping across, black tags with a glyph and a
 * glint, sparkles twinkling between the lines, the edges fading out; it pauses under the pointer. Every line is a
 * standing fact about the offer that's really on (lib/offer.ts): the $1 trial only while checkout is on, never a
 * countdown or a fake discount.
 */
export function SitePromo({ offer }: { offer: Offer }) {
  const free = `${PLANS.free.videos} free videos`;
  const [items, href, label]: [Array<[ReactNode, string, string]>, string, string] = offer.checkout
    ? [
        [
          [<Bolt key="b" />, `$${TRIAL.price} trial`, `Get full-access KivoEdit for $${TRIAL.price}`],
          [<Gift key="g" />, free, "When you sign up, no card needed"],
          [<Check key="c" />, "Cancel anytime", "One click, no questions asked"],
        ],
        `/login?next=${encodeURIComponent("/app/billing?plan=trial")}`,
        `Try KivoEdit for $${TRIAL.price}: ${PLANS[TRIAL.plan].name} for ${TRIAL.days} days with ${TRIAL.videos} video${TRIAL.videos === 1 ? "" : "s"}`,
      ]
    : offer.inviteOnly
      ? [
          [
            [<Bolt key="b" />, "Invite-only beta", "KivoEdit is open to invited creators"],
            [<Gift key="g" />, `${PRO_STYLES.length} styles`, "Each with its own AI editor"],
            [<Check key="c" />, "Works with your AI", "Inside Claude and ChatGPT"],
          ],
          "/login",
          "KivoEdit is an invite-only beta: sign in",
        ]
      : [
          [
            [<Bolt key="b" />, "Free beta", `Get ${free} when you sign up`],
            [<Gift key="g" />, "No card needed", "Nothing to pay during the beta"],
            [<Check key="c" />, `${PRO_STYLES.length} styles`, "Each with its own AI editor"],
          ],
          "/login?next=%2Fapp",
          `Free beta: ${free} when you sign up, no card needed`,
        ];
  const row = (copy: number) => (
    <div key={copy} aria-hidden={copy > 0} className="flex shrink-0 items-center">
      {items.map(([icon, tag, text], i) => (
        <span key={tag} className="inline-flex items-center gap-2.5 whitespace-nowrap pl-7 text-[12.5px] font-bold uppercase italic tracking-[0.02em] text-white [text-shadow:0_1px_0_rgb(0_0_0/0.12)]">
          <Spark delay={(copy * 3 + i) * 0.4} />
          <span className="promo-tag inline-flex items-center gap-1.5 rounded-[6px] bg-ink px-2 py-[3px] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_2px_6px_-2px_rgb(0_0_0/0.45)]">
            {icon}
            {tag}
          </span>
          {text}
          <span aria-hidden className="promo-arrow not-italic">
            →
          </span>
        </span>
      ))}
    </div>
  );
  return (
    <Link href={href} aria-label={label} className="ribbon ribbon-live group relative z-[51] flex h-10 items-center overflow-hidden outline-offset-[-3px]">
      <span aria-hidden className="ribbon-shine pointer-events-none absolute inset-0" />
      <div className="promo-fade flex w-full overflow-hidden">
        <div className="marquee flex w-max" style={{ ["--marquee-speed" as string]: "38s" }}>
          {[0, 1, 2, 3].map(row)}
        </div>
      </div>
    </Link>
  );
}
