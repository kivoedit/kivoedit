import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(" ");

type Variant = "volt" | "hot" | "ink" | "snow" | "ghost" | "outline" | "outline-dark" | "ghost-dark";
const variants: Record<Variant, string> = {
  volt: "btn-glow bg-volt font-semibold text-white",
  hot: "glass-light bg-deep font-semibold text-white hover:bg-[#262626]",
  ink: "glass-dark bg-night-4 font-semibold text-snow hover:bg-night-5",
  snow: "glass-dark border border-edge-2 bg-white font-semibold text-snow hover:bg-surface",
  ghost: "text-snow hover:bg-black/[0.04]",
  outline: "glass-dark border border-edge-2 bg-white font-semibold text-snow hover:bg-surface",
  "outline-dark": "glass-dark border border-edge-2 bg-white font-semibold text-snow shadow-[0_1px_2px_rgb(12_12_12/0.05)] hover:bg-surface",
  "ghost-dark": "text-fog hover:bg-black/[0.04] hover:text-snow",
};
const sizes = { xs: "h-7 px-2.5 text-xs", sm: "h-9 px-3.5 text-sm", md: "h-11 px-4 text-[15px]", lg: "h-14 px-6 text-[17px]" };

export function buttonClass(variant: Variant = "volt", size: keyof typeof sizes = "md", extra?: string) {
  return cx(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[12px] font-medium transition duration-150 disabled:pointer-events-none disabled:opacity-45",
    variants[variant],
    sizes[size],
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
  return <span className={cx("inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent", className)} aria-hidden />;
}

export function Progress({ value, className, dark }: { value: number; className?: string; dark?: boolean }) {
  return (
    <div className={cx("h-1.5 overflow-hidden rounded-full", dark ? "bg-night-4" : "bg-night-4", className)} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-snow transition-[width] duration-700 ease-out" style={{ width: `${Math.max(2, Math.min(100, value * 100))}%` }} />
    </div>
  );
}

export function Mono({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx("font-mono text-[11px] uppercase tracking-[0.16em]", className)}>{children}</span>;
}
