import Link from "next/link";
import { ctaLabel, START_HREF, type Offer } from "@/lib/offer";
import { Kivo } from "../brand/Kivo";
import { IconArrowRight, IconChevronDown } from "../icons";
import { FAQ } from "../marketing/faq";
import { SectionHead } from "./SectionHead";

/** The questions people ask first. Billing questions only while someone can pay. */
const PRODUCT = [
  "Do I need editing experience?",
  "What footage works best?",
  "Can I change the edit after it's made?",
  "Can it edit videos with no one talking, like car or gym edits?",
  "Does it work for talking-head videos?",
  "Can KivoEdit work on a video I already edited?",
  "What is MCP?",
];
const BILLING = ["How much does KivoEdit cost?", "What counts as a video?", "Can I cancel anytime?"];
const PRIVACY = ["Who owns my videos?", "How long do you keep my clips?"];

export type FaqItem = (typeof FAQ)[number];

/** Questions by their wording, in that order (a question that was reworded drops out instead of breaking the page). */
export const faqItems = (qs: string[]) => qs.map((q) => FAQ.find((f) => f.q === q)).filter((f): f is FaqItem => Boolean(f));

/** Questions about paying, shown only while someone can pay (lib/offer.ts). */
export const isBillingQuestion = (f: FaqItem) => f.group === "Plans & billing" || /\b(plan|price|cost|trial)\b/i.test(f.q);

/** Native <details> rows. Rows sharing a `name` open one at a time. */
export function FaqItems({ items, name }: { items: FaqItem[]; name?: string }) {
  return (
    <div className="space-y-2">
      {items.map((f) => (
        <details key={f.q} name={name} className="group rounded-[22px] bg-surface transition-colors open:bg-white open:shadow-[inset_0_0_0_1px_var(--color-edge)]">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-6 px-5 py-4 text-[16px] font-semibold text-ink sm:px-6 [&::-webkit-details-marker]:hidden">
            {f.q}
            <IconChevronDown className="size-5 shrink-0 text-faint transition-transform duration-300 group-open:rotate-180" />
          </summary>
          <p className="-mt-1 px-5 pb-5 pr-12 text-[15.5px] leading-[1.65] text-fog sm:px-6">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

/** The FAQ (one row open at a time), then the closing call to action with the crew. */
export function SiteFaq({ offer }: { offer: Offer }) {
  const items = faqItems([...PRODUCT, ...(offer.checkout ? BILLING : []), ...PRIVACY]);
  return (
    <>
      <section id="faq" aria-labelledby="faq-h" className="scroll-mt-24 px-5 py-20 sm:py-24">
        <div className="rise-in mx-auto max-w-[780px]">
          <SectionHead id="faq-h" eyebrow="🙋 FAQ" title="Questions, answered" />
          <div className="mt-10">
            <FaqItems items={items} name="faq" />
          </div>
          <p className="mt-6 text-center text-[14.5px] text-faint">
            More in the{" "}
            <Link href="/faq" className="font-medium text-ink underline decoration-edge-2 underline-offset-4 hover:decoration-ink">
              full FAQ
            </Link>
            .
          </p>
        </div>
      </section>
      <ClosingCta offer={offer} />
    </>
  );
}

/** The last thing on a page: one line, the main button and the whole crew. */
export function ClosingCta({ offer }: { offer: Offer }) {
  return (
    <>
      <section aria-label="Get started" className="px-3 pb-6 sm:px-5">
        <div className="rise-in relative mx-auto max-w-[1240px] overflow-hidden rounded-[36px] bg-[radial-gradient(80%_70%_at_50%_0%,#ffffff_0%,transparent_70%),linear-gradient(160deg,#dfe9ff_0%,#ffe3ee_100%)] px-6 pt-16 text-center sm:rounded-[44px] sm:pt-20">
          <p className="mx-auto max-w-[12em] font-display text-[clamp(38px,6vw,72px)] font-black leading-[1] tracking-[-0.045em] text-ink">Your next video, edited by Kivo</p>
          <p className="mx-auto mt-5 max-w-[30rem] text-[17px] text-fog">Drop in the clips you already have. Kivo does the rest.</p>
          <div className="mt-8 flex justify-center">
            <Link href={START_HREF} className="if-out pill pill-ink pill-lg">
              {ctaLabel(offer)} <IconArrowRight className="size-4" />
            </Link>
            <Link href="/app" className="if-in pill pill-ink pill-lg">
              Open KivoEdit <IconArrowRight className="size-4" />
            </Link>
          </div>
          <div className="mt-10 flex items-end justify-center gap-[clamp(4px,1.6vw,16px)]" aria-hidden>
            <Kivo character="snip" mood="idle" size="clamp(52px, 10vw, 88px)" />
            <Kivo character="cap" mood="idle" size="clamp(52px, 10vw, 88px)" />
            <Kivo character="kivo" mood="wave" size="clamp(76px, 15vw, 128px)" />
            <Kivo character="beat" mood="idle" size="clamp(52px, 10vw, 88px)" />
            <Kivo character="hue" mood="idle" size="clamp(52px, 10vw, 88px)" />
          </div>
        </div>
      </section>
    </>
  );
}
