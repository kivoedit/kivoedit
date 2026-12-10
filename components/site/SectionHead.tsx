import type { ReactNode } from "react";
import { cx } from "../ui";

/** A section's heading: a small blue tag, the Gabarito title and one line under it. */
export function SectionHead({ eyebrow, title, sub, id, align = "center", className }: { eyebrow?: string; title: ReactNode; sub?: ReactNode; id?: string; align?: "center" | "left"; className?: string }) {
  return (
    <div className={cx("max-w-[46rem]", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && <p className="tag tag-soft">{eyebrow}</p>}
      <h2 id={id} className="mt-4 font-display text-[clamp(34px,5vw,60px)] font-extrabold leading-[1.03] tracking-[-0.04em] text-ink">
        {title}
      </h2>
      {sub && <p className="mt-4 text-[16.5px] leading-relaxed text-fog sm:text-[18px]">{sub}</p>}
    </div>
  );
}
