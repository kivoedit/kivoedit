"use client";
import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { Kivo } from "@/components/brand/Kivo";
import { IconArrowRight, IconMail, IconSearch, IconX } from "@/components/icons";
import { FaqRow } from "@/components/marketing/Sections";
import { cx } from "@/components/ui";

export interface FaqGroup {
  id: string;
  title: string;
  blurb: string;
  items: Array<{ id: string; q: string; a: string }>;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The text with every match of the search lit up in the marker blue. */
function lit(text: string, query: string): ReactNode {
  if (!query) return text;
  const parts = text.split(new RegExp(`(${escape(query)})`, "ig"));
  return parts.map((p, i) => (i % 2 ? <mark key={i} className="faq-mark">{p}</mark> : p));
}

/** Somewhere to write when the answer isn't here: Kivo, the address, a plain promise of what to include. */
function StillStuck({ email, className }: { email: string; className?: string }) {
  return (
    <div className={cx("faq-stuck", className)}>
      <Kivo size={84} mood="wave" nap={false} />
      <p className="mt-3 font-display text-[21px] font-bold tracking-[-0.03em] text-snow">Still stuck?</p>
      <p className="mt-1 text-[14.5px] leading-[1.55] text-fog">Write to us and say what you were trying to make. A link to the project helps.</p>
      <a href={`mailto:${email}`} className="btn btn-white btn-md mt-4 w-full">
        <IconMail className="size-4" /> Write to us
      </a>
      <p className="mt-2 w-full text-center text-[12.5px] text-faint [overflow-wrap:anywhere]">{email}</p>
    </div>
  );
}

/**
 * The whole FAQ: a search over questions and answers (matches lit up, a short list opens by itself), the groups as
 * jump links that follow you down the page on desktop, and a "still stuck?" card. Questions are native <details> with
 * an id each, so /faq#<question> opens straight to the answer.
 */
export function FaqBrowser({ groups, email }: { groups: FaqGroup[]; email: string }) {
  const [q, setQ] = useState("");
  const [hashOpen, setHashOpen] = useState<string | null>(null);
  const searchId = useId();
  const query = q.trim();
  const total = groups.reduce((n, g) => n + g.items.length, 0);

  const results = useMemo(() => {
    if (!query) return null;
    const k = query.toLowerCase();
    return groups.flatMap((g) => g.items.filter((f) => `${f.q} ${f.a}`.toLowerCase().includes(k)).map((f) => ({ ...f, group: g.title })));
  }, [groups, query]);

  // Arriving at /faq#some-question opens that answer.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id && groups.some((g) => g.items.some((f) => f.id === id))) setHashOpen(id);
  }, [groups]);

  return (
    <div>
      <div className="faq-search-wrap">
        <div className="faq-search">
          <label htmlFor={searchId} className="sr-only">
            Search the questions
          </label>
          <IconSearch aria-hidden className="pointer-events-none absolute left-5 top-1/2 size-5 -translate-y-1/2 text-faint" />
          <input id={searchId} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: trial, captions, cancel, MCP…" autoComplete="off" className="faq-input" />
          {q && (
            <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-faint transition hover:bg-night-4 hover:text-snow">
              <IconX className="size-4" />
            </button>
          )}
        </div>
        <p aria-live="polite" className="mt-3 text-center text-[13.5px] text-faint">
          {results ? `${results.length} ${results.length === 1 ? "answer" : "answers"} for “${query}”` : `${total} questions in ${groups.length} groups`}
        </p>
      </div>

      <div className="mx-auto mt-14 grid max-w-[1100px] grid-cols-1 gap-10 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-14">
        <aside className="min-w-0 lg:sticky lg:top-28 lg:self-start">
          <nav aria-label="FAQ groups">
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-faint max-lg:sr-only">Jump to</p>
            <ul className="faq-nav no-scrollbar mt-3 max-lg:mt-0">
              {groups.map((g) => (
                <li key={g.id}>
                  <a
                    href={`#${g.id}`}
                    onClick={(e) => {
                      if (!query) return;
                      // While searching the groups aren't on the page: clear the search, then go once they're back.
                      e.preventDefault();
                      setQ("");
                      requestAnimationFrame(() => requestAnimationFrame(() => {
                        document.getElementById(g.id)?.scrollIntoView();
                        history.replaceState(null, "", `#${g.id}`);
                      }));
                    }}
                    className="faq-nav-link"
                  >
                    {g.title}
                    <span className="faq-nav-n">{g.items.length}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <StillStuck email={email} className="mt-8 max-lg:hidden" />
        </aside>

        <div className="min-w-0">
          {results ? (
            results.length ? (
              <div className="faq-list">
                {results.map((f) => (
                  <FaqRow
                    key={f.id}
                    id={f.id}
                    q={f.q}
                    a={
                      <>
                        <span className="faq-in">{f.group}</span>
                        {lit(f.a, query)}
                      </>
                    }
                    open={results.length <= 3 || undefined}
                    qNode={lit(f.q, query)}
                  />
                ))}
              </div>
            ) : (
              <div className="faq-empty">
                <Kivo size={96} mood="think" nap={false} />
                <p className="mt-4 font-display text-[22px] font-bold tracking-[-0.03em] text-snow">Nothing about “{query}” yet</p>
                <p className="mt-1.5 max-w-sm text-[15px] text-fog">Try a shorter word, or ask us directly. We&apos;ll add the answer here if others need it too.</p>
                <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                  <button type="button" onClick={() => setQ("")} className="btn btn-white btn-md">
                    Show every question
                  </button>
                  <a href={`mailto:${email}`} className="btn btn-primary btn-md">
                    Ask us <IconArrowRight className="size-4" />
                  </a>
                </div>
              </div>
            )
          ) : (
            groups.map((g) => (
              <section key={g.id} id={g.id} aria-labelledby={`${g.id}-h`} className="faq-group">
                <div className="mb-4 flex items-baseline justify-between gap-4 px-1">
                  <h2 id={`${g.id}-h`} className="font-display text-[clamp(24px,2.6vw,30px)] font-bold tracking-[-0.03em] text-snow">
                    {g.title}
                  </h2>
                  <span className="shrink-0 text-[13px] text-faint">{g.items.length} questions</span>
                </div>
                <p className="-mt-2 mb-4 px-1 text-[15px] text-fog">{g.blurb}</p>
                <div className="faq-list">
                  {g.items.map((f) => (
                    <FaqRow key={f.id} id={f.id} q={f.q} a={f.a} open={hashOpen === f.id || undefined} />
                  ))}
                </div>
              </section>
            ))
          )}
          <StillStuck email={email} className="mt-12 lg:hidden" />
        </div>
      </div>
    </div>
  );
}
