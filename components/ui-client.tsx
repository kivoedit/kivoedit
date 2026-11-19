"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "./ui";

/** Small dropdown menu (dark), closes on outside click / Escape. */
export function Menu<T extends string>({
  value,
  options,
  onChange,
  label,
  icon,
  align = "left",
  className,
}: {
  value: T;
  options: Array<{ value: T; label: string; hint?: string }>;
  onChange: (v: T) => void;
  label?: (v: T) => ReactNode;
  icon?: ReactNode;
  align?: "left" | "right";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const current = options.find((o) => o.value === value);
  return (
    <div ref={ref} className={cx("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-edge bg-night-3 px-3 text-xs text-snow/90 transition hover:border-edge-2 hover:text-snow"
      >
        {icon}
        {label ? label(value) : current?.label}
        <svg viewBox="0 0 16 16" className="size-3 opacity-60" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="m4 6 4 4 4-4" />
        </svg>
      </button>
      {open && (
        <div className={cx("absolute bottom-full z-50 mb-2 max-h-80 min-w-48 overflow-auto rounded-2xl border border-edge-2 bg-night-3 p-1.5 shadow-2xl scroll-thin", align === "right" ? "right-0" : "left-0")}>
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
              className={cx("flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left text-sm transition", o.value === value ? "bg-black/[0.04] text-snow" : "text-snow/80 hover:bg-black/[0.04] hover:text-snow")}
            >
              <span className={cx("mt-1.5 size-1.5 shrink-0 rounded-full", o.value === value ? "bg-snow" : "bg-transparent")} />
              <span>
                <span className="block">{o.label}</span>
                {o.hint && <span className="block text-xs text-fog">{o.hint}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Popover panel anchored to a trigger button. */
export function Popover({
  trigger,
  children,
  align = "left",
  side = "top",
  className,
}: {
  trigger: (open: boolean) => ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  align?: "left" | "right";
  /** Which way it opens: above the trigger (toolbars at the bottom) or below it (toolbars at the top). */
  side?: "top" | "bottom";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen(!open)}>{trigger(open)}</div>
      {open && (
        <div className={cx("absolute z-50 rounded-2xl border border-edge-2 bg-night-3 p-4 shadow-2xl", side === "top" ? "bottom-full mb-2" : "top-full mt-2", align === "right" ? "right-0" : "left-0", className)}>
          {typeof children === "function" ? children(() => setOpen(false)) : children}
        </div>
      )}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cx("relative h-5 w-9 shrink-0 rounded-full transition", checked ? "bg-snow" : "bg-edge-2")}>
      <span className={cx("absolute top-0.5 size-4 rounded-full transition", checked ? "left-[18px] bg-white" : "left-0.5 bg-fog")} />
    </button>
  );
}

export function Seg<T extends string>({ value, options, onChange, dark = true, className }: { value: T; options: Array<{ value: T; label: ReactNode }>; onChange: (v: T) => void; dark?: boolean; className?: string }) {
  return (
    <div className={cx("inline-flex rounded-full p-0.5", dark ? "border border-edge bg-night-3" : "border border-line-2 bg-card", className)} role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "h-7 rounded-full px-3 text-xs transition",
            value === o.value ? "bg-white text-snow shadow-[0_1px_3px_rgb(12_12_12/0.12),0_0_0_1px_rgb(12_12_12/0.06)]" : dark ? "text-snow/70 hover:text-snow" : "text-ink-2 hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
