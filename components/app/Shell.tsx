"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Logo } from "../art";
import { IconCard, IconFolder, IconHome, IconLogout, IconMenu, IconPlug, IconPlus, IconSpark, IconX } from "../icons";
import { Progress, cx } from "../ui";
import { openPaywall, PaywallHost } from "./Paywall";

const NAV = [
  { href: "/app", label: "Home", icon: IconHome, exact: true },
  { href: "/app/projects", label: "Projects", icon: IconFolder },
  { href: "/app/connections", label: "Connections", icon: IconPlug },
  { href: "/app/billing", label: "Plan & billing", icon: IconCard },
];

export interface ShellUser {
  name: string;
  email: string;
  plan: string;
  remaining: number;
  limit: number;
  period: "lifetime" | "month";
}

export function Shell({ user, children }: { user: ShellUser; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  return (
    <div className="flex min-h-dvh bg-night text-snow">
      <aside className={cx("fixed inset-y-0 left-0 z-50 w-[252px] border-r border-edge bg-night-2 transition-transform lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
        <Sidebar user={user} path={path} onNavigate={() => setOpen(false)} />
      </aside>
      {open && <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[252px]">
        <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-edge bg-night/90 px-4 backdrop-blur lg:hidden">
          <button type="button" onClick={() => setOpen(true)} className="flex size-9 items-center justify-center rounded-full hover:bg-white/5" aria-label="Open menu">
            <IconMenu className="size-5" />
          </button>
          <Logo href="/app" dark />
          <Link href="/app" className="flex size-9 items-center justify-center rounded-full bg-volt text-ink" aria-label="New video">
            <IconPlus className="size-4" />
          </Link>
        </div>
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 outline-none">
          {children}
        </main>
      </div>
      <PaywallHost />
    </div>
  );
}

function Sidebar({ user, path, onNavigate }: { user: ShellUser; path: string; onNavigate: () => void }) {
  const router = useRouter();
  const initial = (user.name || user.email).trim().charAt(0).toUpperCase();
  return (
    <div className="flex h-full flex-col p-3">
      <div className="flex items-center justify-between px-2 py-2">
        <Logo href="/app" dark />
        <button type="button" onClick={onNavigate} className="flex size-8 items-center justify-center rounded-full hover:bg-white/5 lg:hidden" aria-label="Close menu">
          <IconX className="size-4" />
        </button>
      </div>
      <Link href="/app" onClick={onNavigate} className="mt-4 flex h-10 items-center justify-center gap-2 rounded-xl bg-volt text-sm font-semibold text-ink shadow-[inset_0_-2px_0_rgb(0_0_0/0.15)] transition hover:bg-volt-bright">
        <IconPlus className="size-4" /> New video
      </Link>
      <nav className="mt-5 space-y-0.5">
        {NAV.map((n) => {
          const active = n.exact ? path === n.href : path.startsWith(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cx("flex h-10 items-center gap-3 rounded-xl px-3 text-sm transition", active ? "bg-white/[0.07] text-snow" : "text-snow/70 hover:bg-white/[0.04] hover:text-snow")}
            >
              <n.icon className="size-[18px]" />
              {n.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-3">
        <div className="rounded-2xl border border-edge bg-night-3 p-3.5">
          <div className="flex items-center gap-2 text-xs text-volt">
            <IconSpark className="size-3.5" /> What&apos;s new
          </div>
          <p className="mt-1.5 text-[13px] leading-snug text-snow/80">Motion graphics are here. Ask for “a hook at the start” or “show the numbers”.</p>
        </div>
        <Link href="/app/billing" onClick={onNavigate} className="block rounded-2xl border border-edge p-3.5 transition hover:border-edge-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-fog">{user.plan} plan</span>
            <span className="text-snow/80">
              {user.remaining} / {user.limit} left
            </span>
          </div>
          <Progress dark value={user.limit ? (user.limit - user.remaining) / user.limit : 0} className="mt-2.5" />
          <p className="mt-2 text-[11px] text-fog">{user.period === "month" ? "Videos this month" : "Free videos"}</p>
        </Link>
        {user.plan !== "Pro" && (
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              openPaywall({ reason: "upgrade" });
            }}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-volt text-sm font-bold text-ink shadow-[0_3px_0_var(--color-volt-shadow)] transition hover:bg-volt-bright"
          >
            <IconSpark className="size-4" /> Upgrade
          </button>
        )}
        <div className="flex items-center gap-2.5 rounded-2xl px-2 py-1.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-volt font-display text-sm font-bold text-ink">{initial}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px]">{user.name || "You"}</p>
            <p className="truncate text-[11px] text-fog">{user.email}</p>
          </div>
          <button
            type="button"
            aria-label="Sign out"
            title="Sign out"
            onClick={async () => {
              await authClient.signOut();
              router.push("/");
              router.refresh();
            }}
            className="flex size-8 items-center justify-center rounded-full text-fog transition hover:bg-white/5 hover:text-snow"
          >
            <IconLogout className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
