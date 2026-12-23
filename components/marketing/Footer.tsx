import Link from "next/link";
import { Logo } from "../art";
import { Kivo } from "../brand/Kivo";
import { legal } from "./Legal";

const COLS: Array<[string, Array<[string, string]>]> = [
  ["Product", [["/#crew", "Meet the crew"], ["/#videos", "Examples"], ["/#how", "How it works"], ["/styles", "Styles"], ["/templates", "Templates"], ["/caption-ai", "Caption AI"], ["/pricing", "Pricing"]]],
  ["Company", [["/faq", "FAQ"], ["mailto:SUPPORT", "Contact"], ["/privacy", "Privacy policy"], ["/terms", "Terms of service"], ["/refunds", "Refund policy"], ["/cookies", "Cookies"], ["/licenses", "Open-source notices"]]],
  ["Works with", [["/app/connections", "ChatGPT"], ["/app/connections", "Claude"], ["/app/connections", "Cursor"], ["/app/connections", "Any MCP app"]]],
];

/** Placeholders like "[business address]" stay out of the footer line until they're filled in. */
const real = (v: string) => (v && !v.startsWith("[") && !v.endsWith("example.com") ? v : null);

/**
 * The site footer: the logo and a line about KivoEdit, three link columns, the copyright row, and the brand name set
 * huge and faint underneath with the crew standing on it. Leave them alone for 30 seconds and they nod off.
 */
export function Footer() {
  const l = legal();
  const line = [real(l.entity), real(l.address), real(l.email)].filter(Boolean).join(" · ");
  return (
    <footer className="relative overflow-hidden border-t border-edge bg-white">
      <div className="mx-auto max-w-[1180px] px-5 pt-16">
        <div className="grid gap-12 md:grid-cols-[1.2fr_2fr]">
          <div className="max-w-xs">
            <Logo />
            <p className="mt-4 text-[14.5px] leading-relaxed text-fog">The AI video editor for your raw clips: cuts, captions, music and motion graphics, then any change you ask for.</p>
          </div>
          <div className="grid grid-cols-2 gap-x-10 gap-y-10 sm:grid-cols-3">
            {COLS.map(([h, links]) => (
              <div key={h}>
                <p className="text-[14px] font-semibold text-snow">{h}</p>
                <ul className="mt-3 space-y-0.5">
                  {links.map(([href, label]) => (
                    <li key={label}>
                      <Link href={href === "mailto:SUPPORT" ? `mailto:${l.email}` : href} className="inline-flex min-h-9 items-center text-[14.5px] text-faint transition hover:text-snow">
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-14 flex flex-col gap-2 border-t border-edge pt-6 text-[13px] text-faint md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} KivoEdit. All rights reserved.</p>
          <p>{line || "Made for people who post every day"}</p>
        </div>
        <p className="mt-3 text-[12px] leading-relaxed text-faint/80">Videos on this site are KivoEdit edits of free Pexels footage; captions come from sample voiceovers.</p>
      </div>
      <div aria-hidden className="relative mt-12 select-none">
        <div className="footer-crew">
          {(["snip", "cap", "kivo", "beat", "hue"] as const).map((c) => (
            <Kivo key={c} character={c} size={c === "kivo" ? "clamp(48px, 7.5vw, 104px)" : "clamp(36px, 5.6vw, 78px)"} />
          ))}
        </div>
        <p className="pointer-events-none mx-auto -mb-[0.16em] whitespace-nowrap text-center font-display text-[clamp(84px,20vw,290px)] font-bold leading-[0.86] tracking-[-0.06em] text-night-4">
          KivoEdit
        </p>
      </div>
    </footer>
  );
}
