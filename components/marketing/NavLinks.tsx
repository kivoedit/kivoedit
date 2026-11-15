"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "../ui";

export const NAV_LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#captions", label: "Caption styles" },
  { href: "/#agents", label: "AI agents" },
  { href: "/styles", label: "Styles" },
  { href: "/pricing", label: "Pricing" },
  { href: "/faq", label: "FAQ" },
];

/** Marketing nav links with the current page highlighted (and announced via aria-current). */
export function NavLinks({ variant }: { variant: "bar" | "menu" }) {
  const path = usePathname();
  return (
    <>
      {NAV_LINKS.map((l) => {
        const active = !l.href.includes("#") && path === l.href;
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={cx(
              variant === "bar" ? "rounded-full px-3 py-1.5 transition" : "block rounded-xl px-3 py-2.5 text-sm",
              active ? "bg-white/[0.08] text-snow" : variant === "bar" ? "text-snow/75 hover:bg-white/[0.06] hover:text-snow" : "text-snow/85 hover:bg-white/[0.06]",
            )}
          >
            {l.label}
          </Link>
        );
      })}
    </>
  );
}
