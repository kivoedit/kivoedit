"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cx } from "../ui";

export const NAV_LINKS = [
  { href: "/#reviews", id: "reviews", label: "Reviews" },
  { href: "/#videos", id: "videos", label: "Templates" },
  { href: "/#how", id: "how", label: "How it works" },
  { href: "/#pricing", id: "pricing", label: "Pricing" },
  { href: "/#faq", id: "faq", label: "FAQ" },
];

/** Highlights the section currently on screen (landing page only). */
export function useActiveSection(enabled: boolean) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const els = NAV_LINKS.map((l) => document.getElementById(l.id)).filter((e): e is HTMLElement => Boolean(e));
    // Entries only report what changed, so keep every section's state; none in the band (the hero) means no link is lit.
    const visible = new Map<string, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.set(e.target.id, e.intersectionRatio);
          else visible.delete(e.target.id);
        }
        let best: string | null = null;
        for (const [id, ratio] of visible) if (best === null || ratio > visible.get(best)!) best = id;
        setActive(best);
      },
      { rootMargin: "-40% 0px -50% 0px", threshold: [0, 0.2, 0.5] },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [enabled]);
  return active;
}

/** Which link is "current": the section on screen on the landing page, or the page itself (/pricing, /faq). */
export function useCurrent() {
  const path = usePathname();
  const active = useActiveSection(path === "/");
  return (id: string) => (path === "/" ? active === id : path === `/${id}`);
}

/** Header links: grey until hovered, ink with a small dot under the section on screen. */
export function NavLinks() {
  const current = useCurrent();
  return (
    <>
      {NAV_LINKS.map((l) => {
        const on = current(l.id);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={on ? "true" : undefined}
            className={cx(
              "nav-dots flex h-10 items-center rounded-[10px] px-3.5 text-[15px] font-medium tracking-[-0.01em] transition-colors duration-200 hover:bg-surface",
              on ? "text-snow" : "text-faint hover:text-snow",
            )}
          >
            {l.label}
          </Link>
        );
      })}
    </>
  );
}

/**
 * Marks <html data-scrolled> once the page moves (the pills firm up their shadow) and <html data-past-hero> once the
 * hero's call to action is gone (the header's trial pill unfolds). Pages without a hero get it straight away.
 */
export function ScrollState() {
  const path = usePathname();
  useEffect(() => {
    const root = document.documentElement;
    const hero = document.getElementById("hero");
    const on = () => {
      if (window.scrollY > 12) root.setAttribute("data-scrolled", "");
      else root.removeAttribute("data-scrolled");
      if (!hero || window.scrollY > hero.offsetHeight * 0.62) root.setAttribute("data-past-hero", "");
      else root.removeAttribute("data-past-hero");
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [path]);
  return null;
}
