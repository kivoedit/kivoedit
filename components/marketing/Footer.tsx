import Link from "next/link";
import { Logo } from "../art";

const COLS = [
  { title: "Product", links: [{ href: "/styles", label: "Styles" }, { href: "/pricing", label: "Pricing" }, { href: "/#connect", label: "Connect your AI (MCP)" }, { href: "/app", label: "Open the editor" }] },
  { title: "Help", links: [{ href: "/faq", label: "FAQ" }, { href: "mailto:support@example.com", label: "Contact support" }] },
  { title: "Legal", links: [{ href: "/terms", label: "Terms" }, { href: "/privacy", label: "Privacy" }] },
];

export function Footer() {
  return (
    <footer className="border-t border-white/[0.06] bg-night text-snow">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-[1.5fr_repeat(3,1fr)]">
        <div className="space-y-4">
          <Logo dark />
          <p className="max-w-xs text-sm text-fog">The AI video editor for your camera roll. Cuts, captions, motion graphics and beat sync — then edit by chatting.</p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.16em] text-fog">{c.title}</p>
            <ul className="space-y-2.5 text-sm">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-snow/70 transition hover:text-snow">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] px-5 py-6 text-xs text-fog">
        <span>© {new Date().getFullYear()} Volt · Example footage from Pexels creators (free license)</span>
        <span className="font-serif text-base italic text-snow/70">Edit less. Post more.</span>
      </div>
    </footer>
  );
}
