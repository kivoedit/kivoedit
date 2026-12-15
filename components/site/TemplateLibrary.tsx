"use client";
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { Kivo } from "@/components/brand/Kivo";
import type { BuddyId } from "@/components/brand/buddy-art";
import { IconArrowRight, IconSearch, IconX } from "@/components/icons";
import { ShowcaseVideo } from "@/components/marketing/media";
import { cx } from "@/components/ui";

export interface LibraryItem {
  id: string;
  label: string;
  blurb: string;
  /** What the template does, in plain words (effects, or its blurb). */
  detail: string;
  captions: string;
  group: string;
  groupLabel: string;
  buddy: BuddyId | null;
  clip: { src: string; poster: string } | null;
  href: string;
}

/**
 * The templates as a library: filter chips (with counts) and a search over names and what each template does. Every
 * card is a real KivoEdit export that plays while on screen and opens the app with that template picked. Filtering is
 * plain state on a cached page; nothing is fetched.
 */
export function TemplateLibrary({ items, groups }: { items: LibraryItem[]; groups: Array<{ id: string; label: string }> }) {
  const [group, setGroup] = useState<string>("all");
  const [q, setQ] = useState("");
  const searchId = useId();
  const query = q.trim().toLowerCase();

  const shown = useMemo(
    () => items.filter((t) => (group === "all" || t.group === group) && (!query || `${t.label} ${t.blurb} ${t.detail} ${t.captions} ${t.groupLabel}`.toLowerCase().includes(query))),
    [items, group, query],
  );
  const chips = [{ id: "all", label: "All", n: items.length }, ...groups.map((g) => ({ ...g, n: items.filter((t) => t.group === g.id).length }))].filter((c) => c.n > 0);

  return (
    <div>
      <div className="lib-bar">
        <div role="group" aria-label="Filter templates" className="lib-chips no-scrollbar">
          {chips.map((c) => (
            <button key={c.id} type="button" aria-pressed={group === c.id} onClick={() => setGroup(c.id)} className="lib-chip">
              {c.label}
              <span className="lib-chip-n">{c.n}</span>
            </button>
          ))}
        </div>
        <div className="lib-search">
          <label htmlFor={searchId} className="sr-only">
            Search templates
          </label>
          <IconSearch aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-faint" />
          <input id={searchId} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: podcast, gold, paper…" autoComplete="off" className="lib-input" />
          {q && (
            <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="absolute right-0.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-faint transition hover:bg-night-4 hover:text-snow">
              <IconX className="size-4" />
            </button>
          )}
        </div>
      </div>

      <p aria-live="polite" className="mt-5 text-[14px] text-faint">
        {shown.length === items.length ? `Showing all ${items.length}` : `Showing ${shown.length} of ${items.length}`}
        {query && <> for “{q.trim()}”</>}
      </p>

      {shown.length ? (
        <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4">
          {shown.map((t, k) => (
            <li key={t.id} className="anim-tile" style={{ ["--d" as string]: `${Math.min(k, 8) * 40}ms` }}>
              <Link href={t.href} className="lib-card group">
                <span className="lib-media">
                  {t.clip ? (
                    <ShowcaseVideo clip={t.clip} />
                  ) : (
                    <span className="lib-auto knit">
                      <Kivo size="54%" mood="think" still nap={false} tap={false} />
                    </span>
                  )}
                  <span className="lib-tag">{t.groupLabel}</span>
                  {t.buddy && t.clip && (
                    <span aria-hidden className="lib-buddy">
                      <Kivo character={t.buddy} size={46} still nap={false} tap={false} />
                    </span>
                  )}
                  <span aria-hidden className="lib-use">
                    Use template <IconArrowRight className="size-3.5" />
                  </span>
                </span>
                <span className="mt-3 block px-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-display text-[18px] font-bold leading-tight tracking-[-0.03em] text-snow">{t.label}</span>
                    <IconArrowRight aria-hidden className="size-4 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-volt" />
                  </span>
                  <span className="mt-1 block text-[13.5px] leading-snug text-fog">{t.detail}</span>
                  <span className="mt-2 block text-[12.5px] text-faint">Captions: {t.captions}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="lib-empty">
          <Kivo size={96} mood="think" nap={false} />
          <p className="mt-4 font-display text-[22px] font-bold tracking-[-0.03em] text-snow">No template matches “{q.trim()}”</p>
          <p className="mt-1.5 max-w-sm text-[15px] text-fog">Try another word, or describe the edit you want in your own words: KivoEdit can make it without a template.</p>
          <button
            type="button"
            onClick={() => {
              setQ("");
              setGroup("all");
            }}
            className="btn btn-white btn-md mt-5"
          >
            Show every template
          </button>
        </div>
      )}
    </div>
  );
}
