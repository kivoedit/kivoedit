"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { START_HREF } from "@/lib/offer";
import { IconArrowRight, IconMenu, IconX } from "../icons";
import { cx } from "../ui";

/**
 * The phone menu: a sheet that drops from the nav pill with the section links, sign in and the main button. Escape,
 * a tap outside or picking a link closes it; focus moves into it and back to the button.
 */
export function SiteMenu({ links, cta }: { links: Array<[string, string]>; cta: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    sheet.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!sheet.current?.contains(t) && !button.current?.contains(t)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const close = () => setOpen(false);
  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={id}
        className="pill pill-smoke pill-sm md:hidden"
      >
        {open ? <IconX className="size-4" /> : <IconMenu className="size-4" />}
        Menu
      </button>
      <div
        ref={sheet}
        id={id}
        role="dialog"
        aria-label="Menu"
        className={cx(
          "absolute inset-x-0 top-[calc(100%+8px)] origin-top rounded-[28px] bg-white p-2 text-ink shadow-[0_0_0_1px_rgb(12_12_12/0.06),0_30px_60px_-24px_rgb(12_12_12/0.45)] transition duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] md:hidden",
          open ? "visible translate-y-0 scale-100 opacity-100" : "invisible -translate-y-2 scale-[0.98] opacity-0",
        )}
      >
        <nav aria-label="Menu" className="flex flex-col">
          {links.map(([href, label]) => (
            <a key={href} href={href} onClick={close} className="rounded-[20px] px-5 py-4 font-display text-[24px] font-extrabold tracking-[-0.03em] transition-colors hover:bg-surface">
              {label}
            </a>
          ))}
          <Link href="/login" onClick={close} className="if-out rounded-[20px] px-5 py-4 font-display text-[24px] font-extrabold tracking-[-0.03em] transition-colors hover:bg-surface">
            Sign in
          </Link>
        </nav>
        <Link href={START_HREF} onClick={close} className="if-out pill pill-ink pill-lg mt-2 w-full">
          {cta} <IconArrowRight className="size-4" />
        </Link>
        <Link href="/app" onClick={close} className="if-in pill pill-ink pill-lg mt-2 w-full">
          Open app <IconArrowRight className="size-4" />
        </Link>
      </div>
    </>
  );
}
