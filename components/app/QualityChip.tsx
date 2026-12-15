"use client";
import { useEffect, useRef, type CSSProperties } from "react";
import { cx } from "../ui";

export interface Quality {
  status: "pass" | "warn" | "fail";
  fits: string[];
  checks: Array<{ id: string; label: string; status: "pass" | "warn" | "fail"; detail: string }>;
}

const DOT = { pass: "bg-volt/45", warn: "bg-volt", fail: "bg-danger" } as const;

/**
 * What the quality check found in this render: one chip in the editor's top bar that opens the full list.
 * Quiet when the file is clean; a count when something is worth a look before posting.
 */
export function QualityChip({ quality }: { quality: Quality }) {
  const box = useRef<HTMLDetailsElement>(null);
  const issues = quality.checks.filter((c) => c.status !== "pass");

  // Behave like a menu: Escape or a click elsewhere closes it.
  useEffect(() => {
    const close = (e: Event) => {
      const el = box.current;
      if (!el?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !el.contains(e.target as Node)) el.removeAttribute("open");
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    // The browser owns `open`; a click before hydration finishes must not count as a mismatch.
    <details ref={box} className="relative" suppressHydrationWarning>
      <summary
        className={cx(
          "ke-hit relative inline-flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold transition [&::-webkit-details-marker]:hidden",
          issues.length ? "border-[var(--ke-line)] bg-[var(--ke-wash)] text-snow hover:border-volt" : "border-edge bg-white text-fog hover:border-edge-2 hover:text-snow",
        )}
      >
        <span aria-hidden className={cx("size-1.5 rounded-full", DOT[quality.status])} />
        {issues.length ? `${issues.length} to check` : "Quality checked"}
      </summary>
      <div role="group" aria-label="Quality check" style={{ "--origin": "100% 0" } as CSSProperties} className="ke-pop ke-pop-surface absolute right-0 top-10 z-40 w-[min(340px,calc(100vw-2rem))] p-4 text-left">
        <p className="text-[14px] font-semibold text-snow">{issues.length ? "Worth a look before you post" : "This video passed every check"}</p>
        <ul className="mt-3 space-y-2">
          {[...issues, ...quality.checks.filter((c) => c.status === "pass")].map((c) => (
            <li key={c.id} className="flex items-start gap-2.5 text-[12.5px] leading-snug">
              <span aria-hidden className={cx("mt-[5px] size-1.5 shrink-0 rounded-full", DOT[c.status])} />
              <span className="min-w-0">
                <span className="font-semibold text-snow">{c.label}</span>
                <span className="text-fog"> · {c.detail}</span>
              </span>
            </li>
          ))}
        </ul>
        {quality.fits.length > 0 && <p className="mt-3 border-t border-edge pt-3 text-[12.5px] leading-snug text-fog">Ready for <span className="font-semibold text-snow">{quality.fits.join(", ")}</span>.</p>}
      </div>
    </details>
  );
}
