import type { ReactNode } from "react";
import { cx } from "../ui";

/** A section's heading: a small blue tag, the Gabarito title and one line under it. `as="h1"` for a page's own title. */
export function SectionHead({
  eyebrow,
  title,
  sub,
  id,
  align = "center",
  as: Heading = "h2",
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  sub?: ReactNode;
  id?: string;
  align?: "center" | "left";
  as?: "h1" | "h2";
  className?: string;
}) {
  return (
    <div className={cx("max-w-[46rem]", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && <p className="tag tag-soft">{eyebrow}</p>}
      <Heading id={id} className={cx("mt-4 font-display font-extrabold leading-[1.03] tracking-[-0.04em] text-ink", Heading === "h1" ? "text-[clamp(40px,6.4vw,72px)]" : "text-[clamp(34px,5vw,60px)]")}>
        {title}
      </Heading>
      {sub && <p className="mt-4 text-[16.5px] leading-relaxed text-fog sm:text-[18px]">{sub}</p>}
    </div>
  );
}
