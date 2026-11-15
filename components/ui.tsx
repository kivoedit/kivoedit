import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(" ");

type Variant = "volt" | "ink" | "snow" | "ghost" | "outline" | "outline-dark" | "ghost-dark";
const variants: Record<Variant, string> = {
  volt: "bg-volt font-semibold text-ink hover:-translate-y-px hover:bg-volt-bright active:translate-y-0.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_4px_0_#7c870a,0_14px_30px_-12px_rgb(190_206_22/0.6)] active:shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_1px_0_#7c870a]",
  ink: "bg-ink text-paper hover:bg-ink-2",
  snow: "bg-snow text-ink hover:bg-white",
  ghost: "text-ink hover:bg-ink/5",
  outline: "border border-line-2 bg-card text-ink hover:border-ink/40",
  "outline-dark": "border border-edge-2 bg-night-3 text-snow hover:-translate-y-px hover:border-fog/60 shadow-[0_3px_0_#050604]",
  "ghost-dark": "text-snow/80 hover:bg-white/5 hover:text-snow",
};
const sizes = { xs: "h-7 px-2.5 text-xs", sm: "h-8 px-3 text-sm", md: "h-10 px-4 text-sm", lg: "h-12 px-6 text-[15px]" };

export function buttonClass(variant: Variant = "volt", size: keyof typeof sizes = "md", extra?: string) {
  return cx(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-medium transition duration-150 disabled:pointer-events-none disabled:opacity-45",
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
    <div className={cx("h-1.5 overflow-hidden rounded-full", dark ? "bg-white/10" : "bg-ink/10", className)} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-volt transition-[width] duration-700 ease-out" style={{ width: `${Math.max(2, Math.min(100, value * 100))}%` }} />
    </div>
  );
}

export function Mono({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx("font-mono text-[11px] uppercase tracking-[0.16em]", className)}>{children}</span>;
}
