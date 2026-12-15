"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { IconChevronDown } from "@/components/icons";

export interface TocItem {
  id: string;
  num: string | null;
  label: string;
}

const POLICIES: Array<[string, string]> = [
  ["/terms", "Terms of Service"],
  ["/privacy", "Privacy Policy"],
  ["/refunds", "Refund Policy"],
  ["/cookies", "Cookie Policy"],
  ["/licenses", "Open-source notices"],
];

/** The section you're reading: the last heading that has scrolled up under the header. */
function useActive(items: TocItem[]) {
  const [active, setActive] = useState<string | null>(items[0]?.id ?? null);
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      let current = items[0]?.id ?? null;
      for (const it of items) {
        const el = document.getElementById(it.id);
        if (el && el.getBoundingClientRect().top < 170) current = it.id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [items]);
  return active;
}

function TocList({ items, active, onPick }: { items: TocItem[]; active: string | null; onPick?: () => void }) {
  return (
    <ol className="legal-toc">
      {items.map((it) => (
        <li key={it.id}>
          <a href={`#${it.id}`} onClick={onPick} aria-current={active === it.id ? "location" : undefined} className="legal-toc-link">
            {it.num && <span className="legal-toc-num">{it.num}</span>}
            <span className="min-w-0">{it.label}</span>
          </a>
        </li>
      ))}
    </ol>
  );
}

/** Desktop: the contents, following your place, sticky beside the text. */
export function LegalSide({ items }: { items: TocItem[] }) {
  const active = useActive(items);
  if (items.length < 2) return <div className="max-lg:hidden" />;
  return (
    <aside className="scroll-thin max-lg:hidden lg:sticky lg:top-28 lg:max-h-[calc(100dvh-8rem)] lg:self-start lg:overflow-y-auto lg:pb-6">
      <nav aria-label="On this page">
        <p className="legal-side-h">On this page</p>
        <TocList items={items} active={active} />
      </nav>
    </aside>
  );
}

/** The other legal pages, as a row of pills at the end of each document (the one you're on is marked). */
export function LegalPolicies() {
  const path = usePathname();
  return (
    <nav aria-label="Policies" className="legal-policies">
      <p className="legal-side-h w-full">All policies</p>
      {POLICIES.map(([href, label]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className="legal-policy">
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** Phones and tablets: the contents folded into one row above the text. */
export function LegalTocMobile({ items }: { items: TocItem[] }) {
  const [open, setOpen] = useState(false);
  const active = useActive(items);
  if (items.length < 2) return null;
  return (
    <details open={open} onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)} className="legal-toc-m lg:hidden">
      <summary className="legal-toc-m-sum">
        <span>
          On this page <span className="text-faint">· {items.length} sections</span>
        </span>
        <IconChevronDown aria-hidden className="legal-toc-m-chev size-5 text-faint" />
      </summary>
      <div className="px-2 pb-2">
        <TocList items={items} active={active} onPick={() => setOpen(false)} />
      </div>
    </details>
  );
}
