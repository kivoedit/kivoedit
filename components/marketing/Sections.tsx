import type { ReactNode } from "react";
import { cx } from "../ui";
import { FAQ } from "./faq";

export type FaqItem = (typeof FAQ)[number];

/**
 * One question (native <details>, so it opens with a click, Enter or Space and works without JavaScript): a white
 * row with a round plus that turns into a minus, and the answer rising in once it opens.
 */
export function FaqRow({ q, a, name, id, open, qNode }: { q: string; a: ReactNode; name?: string; id?: string; open?: boolean; qNode?: ReactNode }) {
  return (
    <details name={name} id={id} open={open} className="faq-item group">
      <summary className="faq-q">
        <span className="min-w-0">{qNode ?? q}</span>
        <span aria-hidden className="faq-icon">
          <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
            <path d="M3 8h10" />
            <path d="M8 3v10" className="faq-icon-v" />
          </svg>
        </span>
      </summary>
      <div className="faq-a">
        <p>{a}</p>
      </div>
    </details>
  );
}

/** FAQ accordion: the questions given, or the FAQ filtered by group. */
export function FaqList({ groups, limit, items: given, name, className }: { groups?: string[]; limit?: number; items?: FaqItem[]; name?: string; className?: string }) {
  const items = (given ?? FAQ.filter((f) => !groups || groups.includes(f.group))).slice(0, limit);
  return (
    <div data-reveal className={cx("faq-list", className)}>
      {items.map((f) => (
        <FaqRow key={f.q} q={f.q} a={f.a} name={name} />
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
    .filter((f): f is FaqItem => Boolean(f))
    .filter((f) => checkout || !(f.group === "Plans & billing" || /\b(plan|price|cost|trial|cancel)\b/i.test(f.q)));
  return (
    <div data-reveal className="faq-list">
      {items.map((f) => (
        <FaqRow key={f.q} q={f.q} a={f.a} name="faq" />
      ))}
      {footer}
    </div>
  );
}
