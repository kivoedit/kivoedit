"use client";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cx } from "./ui";

/** Closes on a press outside `root` or on Escape (focus then goes back to the trigger). */
function useDismiss(open: boolean, root: React.RefObject<HTMLElement | null>, close: (refocus: boolean) => void) {
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && close(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close(true);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open, root, close]);
}

/**
 * A small pick-one menu (a listbox). It opens above its trigger, starts on the chosen option, and works from the
 * keyboard: ↑ ↓ Home End to move, Enter or Space to pick, Escape or Tab to close.
 */
export function Menu<T extends string>({
  value,
  options,
  onChange,
  label,
  icon,
  align = "left",
  side = "top",
  className,
  ariaLabel,
}: {
  value: T;
  options: Array<{ value: T; label: string; hint?: string }>;
  onChange: (v: T) => void;
  label?: (v: T) => ReactNode;
  icon?: ReactNode;
  align?: "left" | "right";
  side?: "top" | "bottom";
  className?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const [close] = useState(() => (refocus: boolean) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  });
  useDismiss(open, ref, close);
  // Opening puts focus on the chosen option.
  useEffect(() => {
    if (!open) return;
    const items = [...(list.current?.querySelectorAll<HTMLButtonElement>("[role=option]") ?? [])];
    (items.find((b) => b.getAttribute("aria-selected") === "true") ?? items[0])?.focus();
  }, [open]);
  const current = options.find((o) => o.value === value);
  const onKey = (e: React.KeyboardEvent) => {
    const items = [...(list.current?.querySelectorAll<HTMLButtonElement>("[role=option]") ?? [])];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const go = (i: number) => {
      e.preventDefault();
      items[(i + items.length) % items.length]?.focus();
    };
    if (e.key === "ArrowDown") go(at + 1);
    else if (e.key === "ArrowUp") go(at - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(items.length - 1);
    else if (e.key === "Tab") setOpen(false);
  };
  return (
    <div ref={ref} className={cx("relative", className)}>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        className={cx(
          "ke-hit relative inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition",
          open ? "border-volt bg-white text-snow shadow-[0_0_0_3px_rgb(52_97_209/0.14)]" : "border-edge bg-white text-snow/85 hover:border-edge-2 hover:text-snow",
        )}
      >
        {icon}
        {label ? label(value) : current?.label}
        <svg viewBox="0 0 16 16" className={cx("size-3 opacity-60 transition-transform duration-200", open && "rotate-180")} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="m4 6 4 4 4-4" />
        </svg>
      </button>
      {open && (
        <div
          ref={list}
          id={id}
          role="listbox"
          aria-label={ariaLabel}
          onKeyDown={onKey}
          style={{ "--origin": side === "top" ? (align === "right" ? "100% 100%" : "0 100%") : align === "right" ? "100% 0" : "0 0" } as CSSProperties}
          className={cx(
            "ke-pop ke-pop-surface scroll-thin absolute z-50 max-h-80 min-w-56 overflow-auto p-1.5",
            side === "top" ? "bottom-full mb-2" : "top-full mt-2",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {options.map((o) => {
            const on = o.value === value;
            return (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={on}
                onClick={() => {
                  onChange(o.value);
                  close(true);
                }}
                className={cx("flex w-full items-start gap-2.5 rounded-[12px] px-3 py-2 text-left text-[13.5px] outline-none transition focus-visible:bg-surface", on ? "bg-surface text-snow" : "text-snow/85 hover:bg-surface hover:text-snow")}
              >
                <span aria-hidden className={cx("mt-[5px] flex size-3.5 shrink-0 items-center justify-center rounded-full", on ? "bg-volt" : "ring-1 ring-edge-2")}>
                  {on && <span className="size-1.5 rounded-full bg-white" />}
                </span>
                <span className="min-w-0">
                  <span className={cx("block", on && "font-semibold")}>{o.label}</span>
                  {o.hint && <span className="block text-[12px] text-faint">{o.hint}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** A panel anchored to a trigger button. Escape closes it and returns focus to the trigger. */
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
  const [close] = useState(() => (refocus: boolean) => {
    setOpen(false);
    if (refocus) ref.current?.querySelector<HTMLElement>("button, [href]")?.focus();
  });
  useDismiss(open, ref, close);
  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen(!open)}>{trigger(open)}</div>
      {open && (
        <div
          style={{ "--origin": side === "top" ? (align === "right" ? "100% 100%" : "0 100%") : align === "right" ? "100% 0" : "0 0" } as CSSProperties}
          className={cx("ke-pop ke-pop-surface absolute z-50 p-4", side === "top" ? "bottom-full mb-2" : "top-full mt-2", align === "right" ? "right-0" : "left-0", className)}
        >
          {typeof children === "function" ? children(() => close(false)) : children}
        </div>
      )}
    </div>
  );
}

/** An on/off switch: knit blue when on. */
export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx("ke-hit relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200 disabled:opacity-40", checked ? "bg-volt" : "bg-edge-2")}
    >
      <span
        aria-hidden
        className="absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow-[0_1px_3px_rgb(21_26_58/0.3)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ transform: checked ? "translateX(16px)" : "none" }}
      />
    </button>
  );
}

/** Pick one of a few: a pill row with the chosen option raised. ← → move between options, as in any radio group. */
export function Seg<T extends string>({ value, options, onChange, dark = true, className }: { value: T; options: Array<{ value: T; label: ReactNode }>; onChange: (v: T) => void; dark?: boolean; className?: string }) {
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    const root = e.currentTarget;
    const i = options.findIndex((o) => o.value === value);
    const next = options[(i + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length]!;
    onChange(next.value);
    requestAnimationFrame(() => root.querySelector<HTMLButtonElement>("[aria-checked=true]")?.focus());
  };
  return (
    <div className={cx("inline-flex rounded-full p-[3px]", dark ? "border border-edge bg-surface" : "border border-edge-2 bg-white", className)} role="radiogroup" onKeyDown={onKey}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cx(
              "ke-hit relative h-7 whitespace-nowrap rounded-full px-3 text-[12.5px] font-medium transition",
              on ? "bg-white font-semibold text-snow shadow-[0_1px_3px_rgb(21_26_58/0.14),0_0_0_1px_rgb(21_26_58/0.06)]" : "text-faint hover:text-snow",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
