import type { ReactNode } from "react";
import { Footer } from "./Footer";
import { UPDATED } from "./Legal";
import { ClipHero } from "./Signature";

/**
 * A legal document in the site's signature look: the framed clip header (its "last updated" date in the chip), the
 * text on a white card, the footer. The words live in components/legal.
 */
export function LegalPage({ title, intro, updated = UPDATED, children }: { title: string; intro: ReactNode; updated?: string; children: ReactNode }) {
  return (
    <>
      <ClipHero clip={`Updated ${updated}`} eyebrow="Legal" title={title} sub={intro} />
      <article className="mx-auto max-w-[860px] px-4 pb-24 sm:px-5">
        <div
          className={[
            "rounded-[28px] bg-white px-5 py-8 text-[15.5px] leading-[1.7] text-fog shadow-[inset_0_0_0_1px_var(--color-edge)] sm:px-10 sm:py-11",
            "[&_a]:font-semibold [&_a]:text-snow [&_a]:underline [&_a]:decoration-edge-2 [&_a]:underline-offset-[3px] [&_a:hover]:decoration-volt",
            "[&_h2]:mt-11 [&_h2]:text-[23px] [&_h2]:font-semibold [&_h2]:leading-tight [&_h2]:tracking-[-0.025em] [&_h2]:text-snow [&>h2:first-child]:mt-0",
            "[&_h3]:mt-6 [&_h3]:font-semibold [&_h3]:text-snow [&_p]:mt-3 [&_strong]:font-semibold [&_strong]:text-snow",
            "[&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:mt-1.5 [&_li]:pl-1 [&_li::marker]:text-volt",
            "[&_table]:mt-5 [&_table]:w-full [&_table]:text-left [&_table]:text-[14px] [&_th]:pb-2 [&_th]:pr-4 [&_th]:font-semibold [&_th]:text-snow",
            "[&_td]:border-t [&_td]:border-edge [&_td]:py-3 [&_td]:pr-4 [&_td]:align-top [&_td:first-child]:font-medium [&_td:first-child]:text-snow [&_td:first-child]:[overflow-wrap:anywhere]",
            "[&_code]:rounded-md [&_code]:bg-surface [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[13px] [&_code]:[overflow-wrap:anywhere]",
            "[&_pre]:mt-3 [&_pre]:max-h-72 [&_pre]:overflow-auto [&_pre]:whitespace-pre-wrap [&_pre]:rounded-[16px] [&_pre]:bg-surface [&_pre]:p-4 [&_pre]:text-[12.5px] [&_pre]:leading-relaxed",
          ].join(" ")}
        >
          {children}
        </div>
      </article>
      <Footer />
    </>
  );
}
