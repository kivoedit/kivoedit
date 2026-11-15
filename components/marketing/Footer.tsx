import Link from "next/link";
import { Logo } from "../art";

const COLS: Array<[string, Array<[string, string]>]> = [
  ["Product", [["/#how", "How it works"], ["/#captions", "Caption fonts"], ["/styles", "Styles"], ["/pricing", "Pricing"]]],
  ["Build with it", [["/#agents", "AI agents (MCP)"], ["/skills/volt/SKILL.md", "Agent skill"], ["/app/connections", "API keys"]]],
  ["Company", [["/faq", "FAQ"], ["mailto:support@example.com", "Contact"], ["/privacy", "Privacy"], ["/terms", "Terms"]]],
];

export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-edge/70">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <Logo dark />
          <p className="mt-3 max-w-xs text-[13.5px] leading-relaxed text-fog">The AI video editor for your camera roll. Cuts, captions, motion graphics and beat sync — then edit by chatting.</p>
        </div>
        {COLS.map(([h, links]) => (
          <div key={h}>
            <p className="text-[13px] font-semibold text-snow">{h}</p>
            <ul className="mt-3 space-y-2 text-[13.5px] text-fog">
              {links.map(([href, l]) => (
                <li key={href}>
                  <Link href={href} className="transition hover:text-snow">
                    {l}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-5 pb-6 text-xs text-faint">
        <p>© {new Date().getFullYear()} Volt</p>
        <p>Edit less. Post more.</p>
      </div>
      <p aria-hidden className="pointer-events-none select-none text-center font-display text-[24vw] font-extrabold leading-[0.74] tracking-[-0.06em] text-volt/[0.06]">
        volt
      </p>
    </footer>
  );
}
