import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { Kivo } from "../brand/Kivo";
import { IconMail } from "../icons";
import { LegalPolicies, LegalSide, LegalTocMobile, type TocItem } from "../site/LegalToc";
import { Footer } from "./Footer";

/**
 * Shared layout and facts for the legal pages. The operator's details come from env (LEGAL_ENTITY, LEGAL_ADDRESS,
 * LEGAL_JURISDICTION, SUPPORT_EMAIL) and show as clear placeholders until set — production warns when they're missing.
 * These documents are a solid starting point, not legal advice: have a lawyer review them for your country.
 */
export const legal = () => ({
  entity: process.env.LEGAL_ENTITY || "[the company or person operating KivoEdit]",
  address: process.env.LEGAL_ADDRESS || "[business address]",
  jurisdiction: process.env.LEGAL_JURISDICTION || "[country / state]",
  email: process.env.SUPPORT_EMAIL || "support@example.com",
});

export const UPDATED = "16 November 2026";

/** What a legal document is drawn in (components/legal): this page's look, or the new site's (components/site/SiteLegal.tsx). */
export type LegalShell = (p: { title: string; intro: ReactNode; updated?: string; children: ReactNode }) => ReactNode;

/** The plain text of a piece of JSX (headings with numbers in them, word counts). */
function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number" || typeof node === "bigint") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children);
  return "";
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

/**
 * The document's sections: every top-level <h2> gets an id (so the contents can link to it) and its number, if it
 * has one ("2. Plans..."), in a small round badge; tables get a frame that scrolls sideways on phones. The words
 * themselves are left exactly as written.
 */
function sections(children: ReactNode) {
  const toc: TocItem[] = [];
  const used = new Set<string>();
  const body = Children.map(children, (child) => {
    if (!isValidElement(child)) return child;
    const el = child as ReactElement<{ children?: ReactNode; id?: string; className?: string }>;
    if (el.type === "h2") {
      const text = textOf(el.props.children).trim();
      const m = /^(\d+)\.\s+(.*)$/.exec(text);
      let id = slug(m ? m[2]! : text) || "section";
      while (used.has(id)) id += "-2";
      used.add(id);
      toc.push({ id, num: m ? m[1]! : null, label: m ? m[2]! : text });
      return cloneElement(
        el,
        { id },
        m ? (
          <>
            <span className="legal-num" aria-hidden>
              {m[1]}
            </span>
            <span className="sr-only">{m[1]}. </span>
            {m[2]}
          </>
        ) : (
          el.props.children
        ),
      );
    }
    if (el.type === "table") return <div className="legal-table">{el}</div>;
    return el;
  });
  return { toc, body };
}

/**
 * A legal document, laid out to be read: the knit panel with the title, a "last updated" chip and how long it takes
 * to read; then the contents on the left (sticky on desktop, folded on phones, following your place) and the text in
 * a comfortable measure on the right, ending with who to write to.
 */
export function LegalPage({ title, intro, updated = UPDATED, children }: { title: string; intro: ReactNode; updated?: string; children: ReactNode }) {
  const { toc, body } = sections(children);
  const words = textOf(intro).split(/\s+/).length + textOf(children).split(/\s+/).length;
  const minutes = Math.max(1, Math.round(words / 230));
  const email = legal().email;
  return (
    <div className="overflow-x-clip">
      <section aria-labelledby="legal-h" className="px-3 sm:px-4">
        <div className="site-hero knit relative isolate overflow-hidden rounded-[32px] bg-surface px-5 pb-14 pt-12 sm:px-10 sm:pb-16 sm:pt-16">
          <div className="relative mx-auto max-w-[1100px]">
            <div className="anim-up-10 flex flex-wrap items-center gap-2">
              <p className="site-chip">
                <span aria-hidden className="site-chip-dot" />
                Legal
              </p>
              <p className="legal-updated">
                <CalendarIcon />
                Last updated <time>{updated}</time>
              </p>
              <p className="legal-updated">
                <ClockIcon />
                {minutes} min read
              </p>
            </div>
            <h1 id="legal-h" className="anim-up-20 mt-6 max-w-[16ch] font-display text-[clamp(40px,5.6vw,68px)] font-extrabold leading-[1.02] tracking-[-0.04em] text-snow [--d:80ms]">
              {title}
            </h1>
            <div className="legal-intro anim-up-20 mt-5 max-w-[62ch] text-[17px] leading-[1.65] text-fog sm:text-[18px] [--d:160ms]">{intro}</div>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-[1100px] grid-cols-1 gap-8 px-5 pb-24 pt-10 sm:px-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-16 lg:pt-14">
        <LegalSide items={toc} />
        <div className="min-w-0">
          <LegalTocMobile items={toc} />
          <article className="legal-doc">{body}</article>
          <div className="legal-contact">
            <Kivo size={72} mood="idle" still nap={false} />
            <div className="min-w-0">
              <p className="font-display text-[19px] font-bold tracking-[-0.03em] text-snow">Questions about this policy?</p>
              <p className="mt-1 text-[15px] text-fog">
                Write to{" "}
                <a href={`mailto:${email}`} className="font-semibold text-snow underline decoration-volt/40 underline-offset-[3px] hover:decoration-volt [overflow-wrap:anywhere]">
                  {email}
                </a>{" "}
                and we&apos;ll get back to you.
              </p>
            </div>
            <a href={`mailto:${email}`} className="btn btn-white btn-md shrink-0 max-sm:w-full">
              <IconMail className="size-4" /> Email us
            </a>
          </div>
          <LegalPolicies />
        </div>
      </div>
      <Footer />
    </div>
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4 text-volt" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3.5" y="5" width="17" height="15" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4 text-volt" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}
