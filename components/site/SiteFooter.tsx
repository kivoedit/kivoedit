import Link from "next/link";
import { LogoMark } from "../art";
import { legal } from "../marketing/Legal";

/** Placeholders like "[business address]" stay out of the footer until they're filled in. */
const real = (v: string) => (v && !v.startsWith("[") && !v.endsWith("example.com") ? v : null);

/** The new site's footer: the logo, the links that matter, legal links and the operator's details once they're set. */
export function SiteFooter({ home = "" }: { home?: string }) {
  const l = legal();
  const cols: Array<[string, Array<[string, string]>]> = [
    ["Product", [[`${home}#styles`, "Styles"], [`${home}#how`, "How it works"], [`${home}#pricing`, "Pricing"], ["/templates", "Templates"], ["/faq", "FAQ"]]],
    ["Company", [[`mailto:${l.email}`, "Contact"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["/refunds", "Refunds"], ["/cookies", "Cookies"], ["/licenses", "Open source"]]],
  ];
  const line = [real(l.entity), real(l.address), real(l.email)].filter(Boolean).join(" · ");
  return (
    <footer className="px-5 pb-10 pt-16">
      <div className="mx-auto max-w-[1180px]">
        <div className="flex flex-col justify-between gap-10 md:flex-row">
          <div className="max-w-xs">
            <Link href={home || "/"} className="inline-flex items-center gap-2" aria-label="KivoEdit home">
              <LogoMark className="size-8" />
              <span className="font-display text-[22px] font-extrabold tracking-[-0.03em] text-ink">KivoEdit</span>
            </Link>
            <p className="mt-3 text-[14.5px] leading-relaxed text-fog">The AI video editor for your raw clips, with Kivo and the crew doing the editing.</p>
          </div>
          <div className="grid grid-cols-2 gap-x-14 gap-y-8">
            {cols.map(([h, links]) => (
              <div key={h}>
                <p className="text-[13.5px] font-semibold text-ink">{h}</p>
                <ul className="mt-2">
                  {links.map(([href, label]) => (
                    <li key={label}>
                      <a href={href} className="inline-flex min-h-9 items-center text-[14.5px] text-faint transition-colors hover:text-ink">
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-12 flex flex-col gap-1.5 border-t border-edge pt-6 text-[13px] text-faint md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} KivoEdit</p>
          {line && <p>{line}</p>}
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-faint/80">Videos on this site are KivoEdit edits of free Pexels footage. Kivo and the crew are KivoEdit&rsquo;s own characters.</p>
      </div>
    </footer>
  );
}
