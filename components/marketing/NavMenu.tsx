"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { TRIAL_CTA } from "@/lib/plans";
import { IconMenu, IconX } from "../icons";
import { cx } from "../ui";
import { NAV_LINKS, useCurrent } from "./NavLinks";

/**
 * Phone menu: the header bar's menu button opens a white sheet under the bar with the links (they slide in one after
 * another) and the two calls to action. Closes on the backdrop, Escape, any link, or when the window grows.
 */
export function NavMenu({ signedIn, trialHref }: { signedIn: boolean; trialHref: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const current = useCurrent();

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    sheet.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    const onResize = () => window.innerWidth >= 1024 && close(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open, close]);

  const linkIn = "animate-[link-in_0.4s_cubic-bezier(0.22,1,0.36,1)_backwards]";
  return (
    <>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="site-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((o) => !o)}
        className="relative z-[70] flex size-11 shrink-0 items-center justify-center rounded-[12px] border border-edge bg-white text-snow transition hover:bg-surface lg:hidden"
      >
        {open ? <IconX className="size-5" /> : <IconMenu className="size-5" />}
      </button>
      {open && (
        <>
          <div aria-hidden onClick={() => close()} className="fixed inset-0 z-[60] animate-[overlay-in_0.25s_ease-out] bg-white/70 backdrop-blur-sm lg:hidden" />
          <div
            ref={sheet}
            id="site-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="fixed inset-x-3 top-[calc(var(--nav-h)+4px)] z-[65] mx-auto max-w-[480px] animate-[sheet-in_0.32s_cubic-bezier(0.22,1,0.36,1)] rounded-[20px] border border-edge bg-white p-3 shadow-lift lg:hidden"
          >
            <nav aria-label="Main" className="flex flex-col">
              {NAV_LINKS.map((l, i) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => close(false)}
                  aria-current={current(l.id) ? "true" : undefined}
                  style={{ animationDelay: `${60 + i * 40}ms` }}
                  className={cx("flex min-h-12 items-center rounded-[12px] px-4 text-[16px] font-medium text-snow transition hover:bg-surface", current(l.id) && "bg-surface", linkIn)}
                >
                  {l.label}
                </Link>
              ))}
            </nav>
            <div className="mt-2 grid gap-2 border-t border-edge pt-3">
              {signedIn ? (
                <Link href="/app" onClick={() => close(false)} className={cx("btn btn-primary btn-md w-full", linkIn)}>
                  Open KivoEdit
                </Link>
              ) : (
                <>
                  <Link href={trialHref} onClick={() => close(false)} className={cx("btn btn-primary btn-md w-full", linkIn)}>
                    {TRIAL_CTA}
                  </Link>
                  <Link href="/login" onClick={() => close(false)} className={cx("btn btn-white btn-md w-full", linkIn)}>
                    Sign in
                  </Link>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
