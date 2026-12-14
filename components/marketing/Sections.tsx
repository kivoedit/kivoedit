import type { ReactNode } from "react";
import { IconChevronDown } from "../icons";
import { FAQ } from "./faq";

/** One question: a white row with a chevron that turns when it opens. */
function Row({ q, a, name }: { q: string; a: string; name?: string }) {
  return (
    <details name={name} className="group rounded-[16px] border border-edge bg-white transition duration-300 open:shadow-soft">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-6 rounded-[16px] px-5 py-[18px] text-[16px] font-semibold tracking-[-0.01em] text-snow sm:px-6 [&::-webkit-details-marker]:hidden">
        {q}
        <IconChevronDown className="size-5 shrink-0 text-faint transition duration-300 group-open:rotate-180 group-open:text-snow" />
      </summary>
      <p className="-mt-1 max-w-2xl px-5 pb-5 pr-12 text-[15.5px] leading-[1.65] text-fog sm:px-6">{a}</p>
    </details>
  );
}

/** FAQ accordion (native <details>): the questions given, or the FAQ filtered by group. */
export function FaqList({ groups, limit, items: given, name }: { groups?: string[]; limit?: number; items?: (typeof FAQ)[number][]; name?: string }) {
  const items = (given ?? FAQ.filter((f) => !groups || groups.includes(f.group))).slice(0, limit);
  return (
    <div data-reveal className="space-y-2 rounded-[24px] bg-surface p-2.5 sm:p-3">
      {items.map((f) => (
        <Row key={f.q} q={f.q} a={f.a} name={name} />
      ))}
    </div>
  );
}

/** The handful of questions people actually ask, in one FAQ card, with a closing row. */
const TOP = [
  "Can I fully edit a video in minutes with KivoEdit?",
  "Do I need editing experience?",
  "What footage works best?",
  "Can I change the edit after it's made?",
  "What is MCP?",
  "How does the $1 trial work?",
  "How much does KivoEdit cost?",
  "Can I cancel anytime?",
  "Who owns my videos?",
];

/** `checkout`: payments are on (lib/offer.ts); until then the questions about paying are left out. */
export function FaqTop({ footer, checkout = true }: { footer?: ReactNode; checkout?: boolean }) {
  const items = TOP.map((q) => FAQ.find((f) => f.q === q))
    .filter((f): f is (typeof FAQ)[number] => Boolean(f))
    .filter((f) => checkout || !(f.group === "Plans & billing" || /\b(plan|price|cost|trial|cancel)\b/i.test(f.q)));
  return (
    <div data-reveal className="space-y-2 rounded-[24px] bg-surface p-2.5 sm:p-3">
      {items.map((f) => (
        <Row key={f.q} q={f.q} a={f.a} name="faq" />
      ))}
      {footer}
    </div>
  );
}
