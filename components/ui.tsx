import Link from "next/link";
import type { ComponentProps, CSSProperties, ReactNode } from "react";

export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(" ");

type Variant = "volt" | "hot" | "ink" | "snow" | "ghost" | "outline" | "outline-dark" | "ghost-dark";
/**
 * The app's buttons (docs/DESIGN.md): knit blue for the one primary action per view, navy for a strong secondary,
 * white with a hairline for the rest, and quiet ghosts. Every press scales to 0.98.
 */
const variants: Record<Variant, string> = {
  volt: "btn-glow bg-volt font-semibold text-white",
  hot: "glass-light bg-deep font-semibold text-white hover:bg-[#242b58]",
  ink: "glass-dark bg-night-4 font-semibold text-snow hover:bg-night-5",
  snow: "glass-dark border border-edge-2 bg-white font-semibold text-snow hover:bg-surface",
  ghost: "font-medium text-snow hover:bg-surface",
  outline: "glass-dark border border-edge-2 bg-white font-semibold text-snow hover:bg-surface",
  "outline-dark": "glass-dark border border-edge-2 bg-white font-semibold text-snow shadow-[0_1px_2px_rgb(21_26_58/0.05)] hover:bg-surface",
  "ghost-dark": "font-medium text-fog hover:bg-surface hover:text-snow",
};
const sizes = { xs: "h-8 rounded-[10px] px-3 text-[12.5px]", sm: "h-10 rounded-[12px] px-4 text-[13.5px]", md: "h-11 rounded-[14px] px-5 text-[15px]", lg: "h-14 rounded-[16px] px-7 text-[16.5px]" };

export function buttonClass(variant: Variant = "volt", size: keyof typeof sizes = "md", extra?: string) {
  return cx(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap transition duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45",
    sizes[size],
    variants[variant],
    extra,
  );
}

export function Button({ variant = "volt", size = "md", className, ...props }: ComponentProps<"button"> & { variant?: Variant; size?: keyof typeof sizes }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({ variant = "volt", size = "md", className, ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: keyof typeof sizes }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cx("inline-block size-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent", className)} aria-hidden />;
}

/** A knit-blue progress bar. `live` adds a soft light running along the fill while something is happening. */
export function Progress({ value, className, live = false, label }: {
  value: number;
  className?: string;
  live?: boolean;
  label?: string;
  /** @deprecated Does nothing: the bar looks the same everywhere. Still accepted because the editor passes it. */
  dark?: boolean;
}) {
  const v = Math.max(0.02, Math.min(1, value));
  return (
    <div
      className={cx("ke-progress", className)}
      data-live={live ? "" : undefined}
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(Math.min(1, Math.max(0, value)) * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      style={{ "--v": v } as CSSProperties}
    >
      <i />
    </div>
  );
}

/**
 * The header every app page shares: a display title (font-display), a line under it, and the page's actions on the right.
 * `kicker` sits above the title (a small label such as "Development").
 */
export function PageHeader({ title, sub, actions, kicker, className }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; kicker?: ReactNode; className?: string }) {
  return (
    <header className={cx("flex flex-wrap items-end justify-between gap-x-6 gap-y-4", className)}>
      <div className="min-w-0">
        {kicker && <p className="ke-label mb-2">{kicker}</p>}
        <h1 className="ke-title text-[30px] sm:text-[38px]">{title}</h1>
        {sub && <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-fog">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
