import type { ReactNode } from "react";
import { UPDATED } from "../marketing/Legal";

/**
 * A legal document in the new look: the title on the page, the text on a white card. The words live in
 * components/legal, shared with the old site, so the two can't drift apart.
 */
export function SiteLegal({ title, intro, updated = UPDATED, children }: { title: string; intro: ReactNode; updated?: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-[820px] px-4 pb-16 pt-10 sm:px-5 sm:pt-16">
      <header className="px-1 text-center">
        <p className="tag tag-soft">Last updated {updated}</p>
        <h1 className="mt-4 font-display text-[clamp(38px,6vw,64px)] font-extrabold leading-[1.04] tracking-[-0.04em] text-ink">{title}</h1>
        <div className="mx-auto mt-5 max-w-[40rem] text-[16.5px] leading-relaxed text-fog sm:text-[18px]">{intro}</div>
      </header>
      <div
        className={[
          "mt-10 rounded-[28px] bg-white px-5 py-8 text-[15.5px] leading-[1.7] text-fog shadow-[inset_0_0_0_1px_var(--color-edge)] sm:px-10 sm:py-11",
          "[&_a]:font-semibold [&_a]:text-ink [&_a]:underline [&_a]:decoration-edge-2 [&_a]:underline-offset-[3px] [&_a:hover]:decoration-volt",
          "[&_h2]:mt-11 [&_h2]:font-display [&_h2]:text-[23px] [&_h2]:font-extrabold [&_h2]:leading-tight [&_h2]:tracking-[-0.025em] [&_h2]:text-ink [&>h2:first-child]:mt-0",
          "[&_h3]:mt-6 [&_h3]:font-semibold [&_h3]:text-ink [&_p]:mt-3 [&_strong]:font-semibold [&_strong]:text-ink",
          "[&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:mt-1.5 [&_li]:pl-1 [&_li::marker]:text-volt",
          "[&_table]:mt-5 [&_table]:w-full [&_table]:text-left [&_table]:text-[14px] [&_th]:pb-2 [&_th]:pr-4 [&_th]:font-semibold [&_th]:text-ink",
          "[&_td]:border-t [&_td]:border-edge [&_td]:py-3 [&_td]:pr-4 [&_td]:align-top [&_td:first-child]:font-medium [&_td:first-child]:text-ink [&_td:first-child]:[overflow-wrap:anywhere]",
          "[&_code]:rounded-md [&_code]:bg-surface [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[13px] [&_code]:[overflow-wrap:anywhere]",
          "[&_pre]:mt-3 [&_pre]:max-h-72 [&_pre]:overflow-auto [&_pre]:whitespace-pre-wrap [&_pre]:rounded-[16px] [&_pre]:bg-surface [&_pre]:p-4 [&_pre]:text-[12.5px] [&_pre]:leading-relaxed",
        ].join(" ")}
      >
        {children}
      </div>
    </article>
  );
}
