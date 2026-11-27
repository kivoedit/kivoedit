"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type CSSProperties } from "react";
import { authClient } from "@/lib/auth-client";
import { Logo, LogoMark } from "../art";
import { IconCard, IconChevronLeft, IconFolder, IconHome, IconLogout, IconMenu, IconPlug, IconPlus, IconSearch, IconSpark, IconX } from "../icons";
import { Progress, cx } from "../ui";
import { openPaywall, PaywallHost } from "./Paywall";

const NAV = [
  { href: "/app", label: "Home", icon: IconHome, exact: true },
  { href: "/app/projects", label: "Projects", icon: IconFolder },
  { href: "/app/connections", label: "Connections", icon: IconPlug },
  { href: "/app/billing", label: "Plan & billing", icon: IconCard },
];

/** Breadcrumb names for the top bar. */
const PAGES: Array<[string, string]> = [
  ["/app/projects", "Projects"],
  ["/app/connections", "Connections"],
  ["/app/billing", "Plan & billing"],
  ["/app/setup", "Setup"],
  ["/app/admin/reviews", "Reviews"],
  ["/app/new", "New video"],
];

export interface ShellUser {
  name: string;
  email: string;
  plan: string;
  remaining: number;
  limit: number;
  period: "lifetime" | "month";
}

type SetupGap = { key: string; what: string; fix: string; href?: string };

const rise = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

/** Development only: says plainly which keys are missing, so a missing setup never looks like a broken editor. */
function SetupBanner({ gaps }: { gaps: SetupGap[] }) {
  const [hidden, setHidden] = useState(false);
  if (!gaps.length || hidden) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-edge bg-surface px-4 py-2 text-[12.5px] text-snow sm:px-6">
      <span className="rounded-md bg-deep px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.02em] text-white">Dev setup</span>
      {gaps.map((g) => (
        <span key={g.key}>
          <span className="font-semibold">{g.what}</span> —{" "}
          {g.href ? (
            <a href={g.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
              {g.fix}
            </a>
          ) : (
            g.fix
          )}
        </span>
      ))}
      <Link href="/app/setup" className="font-semibold underline underline-offset-2">
        Open the setup checklist
      </Link>
      <button type="button" onClick={() => setHidden(true)} className="ml-auto flex size-8 items-center justify-center rounded-full text-fog hover:text-snow" aria-label="Hide setup notes">
        <IconX className="size-3.5" />
      </button>
    </div>
  );
}

function Avatar({ user, className }: { user: ShellUser; className?: string }) {
  const initial = (user.name || user.email).trim().charAt(0).toUpperCase();
  return (
    <span title={user.email} className={cx("flex shrink-0 items-center justify-center rounded-full bg-deep text-[13px] font-semibold text-white ring-2 ring-white shadow-[0_4px_12px_-4px_rgb(12_12_12/0.25)]", className)}>
      {initial}
    </span>
  );
}

/**
 * Ref 02's top bar: a back tile and a forward arrow, the breadcrumbs, then on the right a glass search field over your
 * videos, how much of the plan is left, and your avatar. Its items rise in one after another. Not on the editor,
 * which has its own toolbar.
 */
function TopBar({ path, user }: { path: string; user: ShellUser }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const page = PAGES.find(([p]) => path.startsWith(p))?.[1];
  return (
    <div className="sticky top-0 z-30 hidden h-16 items-center gap-3 border-b border-edge bg-white/80 px-6 backdrop-blur-xl lg:flex">
      <div className="anim-tile flex items-center gap-1.5" style={rise(120)}>
        <button type="button" onClick={() => router.back()} className="flex size-9 items-center justify-center rounded-[10px] border border-edge bg-white text-fog shadow-[0_1px_2px_rgb(12_12_12/0.05)] transition hover:border-edge-2 hover:text-snow" aria-label="Back">
          <IconChevronLeft className="size-4" />
        </button>
        <button type="button" onClick={() => router.forward()} className="flex size-9 items-center justify-center rounded-[10px] text-faint transition hover:text-snow" aria-label="Forward">
          <IconChevronLeft className="size-4 rotate-180" />
        </button>
      </div>
      <nav aria-label="Breadcrumb" className="anim-tile flex min-w-0 items-center gap-2 text-[14px]" style={rise(160)}>
        {page ? (
          <>
            <Link href="/app" className="text-faint transition hover:text-snow">
              Home
            </Link>
            <span aria-hidden className="text-faint/60">
              ›
            </span>
            <span aria-current="page" className="truncate font-medium text-snow">
              {page}
            </span>
          </>
        ) : (
          <span aria-current="page" className="font-medium text-snow">
            Home
          </span>
        )}
      </nav>
      <form
        role="search"
        className="anim-tile relative ml-auto w-full max-w-[300px]"
        style={rise(200)}
        onSubmit={(e) => {
          e.preventDefault();
          router.push(`/app/projects${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
        }}
      >
        <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search your videos…"
          aria-label="Search your videos"
          className="h-10 w-full rounded-full border border-edge bg-surface pl-10 pr-4 text-[14px] text-snow outline-none transition placeholder:text-faint focus:border-edge-2 focus:bg-white focus:ring-4 focus:ring-black/[0.05] [&::-webkit-search-cancel-button]:hidden"
        />
      </form>
      <Link href="/app/billing" className="anim-tile inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-edge bg-white px-3.5 text-[13.5px] text-fog shadow-[0_1px_2px_rgb(12_12_12/0.04)] transition hover:border-edge-2 hover:text-snow" style={rise(240)}>
        <span aria-hidden className="size-1.5 rounded-full bg-snow" />
        <span>
          <b className="font-semibold tabular-nums text-snow">{user.remaining}</b> of {user.limit} {user.period === "month" ? "left this month" : "free left"}
        </span>
        <span className="rounded-full bg-night-4 px-2 py-0.5 text-[12px] font-semibold text-snow">{user.plan}</span>
      </Link>
      <span className="anim-tile" style={rise(280)}>
        <Avatar user={user} className="size-9" />
      </span>
    </div>
  );
}

export function Shell({ user, children, setup = [] }: { user: ShellUser; children: React.ReactNode; setup?: SetupGap[] }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const editor = path.startsWith("/app/p/");
  return (
    <div className="flex min-h-dvh bg-canvas text-snow">
      {/* Ref 02: an icon rail on desktop; on phones the same sidebar opens as a full drawer. */}
      <aside className={cx("fixed inset-y-0 left-0 z-50 w-[252px] border-r border-edge bg-white transition-transform duration-200 ease-out lg:w-[68px] lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
        <Sidebar user={user} path={path} onNavigate={() => setOpen(false)} />
      </aside>
      {open && <div className="fixed inset-0 z-40 bg-white/60 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} />}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[68px]">
        <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-edge bg-white/85 px-3 backdrop-blur-xl lg:hidden">
          <button type="button" onClick={() => setOpen(true)} className="flex size-11 items-center justify-center rounded-full transition hover:bg-surface" aria-label="Open menu">
            <IconMenu className="size-5" />
          </button>
          <Logo href="/app" />
          <Link href="/app" className="btn btn-primary flex size-11 items-center justify-center p-0" aria-label="New video">
            <IconPlus className="size-[18px]" />
          </Link>
        </div>
        <SetupBanner gaps={setup} />
        {!editor && <TopBar path={path} user={user} />}
        <main id="main" tabIndex={-1} className="relative isolate min-w-0 flex-1 outline-none">
          {/* Ref 02's light from the top on the inner pages (home draws its own, the editor has none). */}
          {!editor && path !== "/app" && <div aria-hidden className="beam pointer-events-none absolute inset-x-0 top-0 -z-10 h-[460px] opacity-60" />}
          {children}
        </main>
      </div>
      <PaywallHost />
    </div>
  );
}

/** How much of the plan is left, as a ring: the compact form of the usage card for the icon rail. */
function UsageRing({ used, remaining }: { used: number; remaining: number }) {
  const r = 15;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative flex size-10 items-center justify-center">
      <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="18" cy="18" r={r} fill="none" strokeWidth="3" className="stroke-night-4" />
        <circle cx="18" cy="18" r={r} fill="none" strokeWidth="3" strokeLinecap="round" className="stroke-snow" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0.02, Math.min(1, used)))} />
      </svg>
      <span className="text-[11px] font-semibold tabular-nums text-snow">{remaining}</span>
    </span>
  );
}

/** Ref 02 rail tile (desktop, 40px) that is a labelled row in the phone drawer. */
const tile = "anim-tile flex h-11 items-center gap-3 rounded-[12px] px-3 text-[14px] transition duration-150 lg:size-10 lg:justify-center lg:px-0";

function Sidebar({ user, path, onNavigate }: { user: ShellUser; path: string; onNavigate: () => void }) {
  const router = useRouter();
  const used = user.limit ? (user.limit - user.remaining) / user.limit : 0;
  const usageLabel = `${user.remaining} of ${user.limit} ${user.period === "month" ? "videos left this month" : "free videos left"}`;
  const signOut = async () => {
    await authClient.signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <div className="flex h-full flex-col p-3 lg:items-center lg:px-0 lg:py-4">
      <div className="flex items-center justify-between px-2 py-1 lg:px-0">
        {/* Ref 02's white logo tile in the rail; the full wordmark in the drawer. */}
        <Link href="/app" onClick={onNavigate} aria-label="KivoEdit home" className="anim-tile hidden size-10 place-items-center rounded-[12px] bg-white shadow-nav lg:grid" style={rise(40)}>
          <LogoMark className="size-[72%]" />
        </Link>
        <Logo href="/app" className="lg:hidden" />
        <button type="button" onClick={onNavigate} className="flex size-9 items-center justify-center rounded-full transition hover:bg-surface lg:hidden" aria-label="Close menu">
          <IconX className="size-4" />
        </button>
      </div>

      <Link href="/app" onClick={onNavigate} title="New video" className={cx(tile, "btn-primary mt-5 justify-center rounded-[12px] font-semibold text-white lg:mt-6")} style={rise(80)}>
        <IconPlus className="size-[18px]" />
        <span className="lg:sr-only">New video</span>
      </Link>

      <nav aria-label="App" className="mt-5 space-y-1.5 lg:flex lg:flex-col lg:items-center">
        {NAV.map((n, i) => {
          const active = n.exact ? path === n.href : path.startsWith(n.href) || (n.href === "/app/projects" && path.startsWith("/app/p/"));
          return (
            <Link
              key={n.href}
              href={n.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              title={n.label}
              style={rise(120 + i * 40)}
              className={cx(
                tile,
                "relative",
                active
                  ? "bg-surface font-semibold text-snow ring-1 ring-edge before:absolute before:-left-3 before:top-1/2 before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-full before:bg-snow max-lg:before:hidden"
                  : "font-medium text-faint hover:bg-surface hover:text-snow",
              )}
            >
              <n.icon className="size-[18px] shrink-0" />
              <span className="lg:sr-only">{n.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-3 lg:flex lg:flex-col lg:items-center lg:space-y-2">
        <Link href="/app/billing" onClick={onNavigate} className="block rounded-[16px] border border-edge bg-surface p-3.5 transition hover:border-edge-2 lg:hidden">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-medium text-fog">{user.plan} plan</span>
            <span className="font-semibold tabular-nums text-snow">
              {user.remaining} / {user.limit} left
            </span>
          </div>
          <Progress dark value={used} className="mt-2.5" />
          <p className="mt-2 text-[11.5px] text-faint">{user.period === "month" ? "Videos this month" : "Free videos"}</p>
        </Link>
        <Link href="/app/billing" title={usageLabel} aria-label={usageLabel} className="anim-tile hidden size-10 items-center justify-center rounded-full transition hover:bg-surface lg:flex" style={rise(320)}>
          <UsageRing used={used} remaining={user.remaining} />
        </Link>

        {user.plan !== "Pro" && (
          <button
            type="button"
            title="Upgrade"
            onClick={() => {
              onNavigate();
              openPaywall({ reason: "upgrade" });
            }}
            style={rise(360)}
            className={cx(tile, "w-full justify-center border border-edge bg-white font-semibold text-snow hover:bg-surface")}
          >
            <IconSpark className="size-4 text-snow" />
            <span className="lg:sr-only">Upgrade</span>
          </button>
        )}

        <div className="anim-tile flex items-center gap-2.5 rounded-[16px] px-2 py-1.5 lg:flex-col lg:gap-1.5 lg:px-0" style={rise(400)}>
          <Avatar user={user} className="size-9" />
          <div className="min-w-0 flex-1 lg:hidden">
            <p className="truncate text-[13px] font-medium">{user.name || "You"}</p>
            <p className="truncate text-[11.5px] text-faint">{user.email}</p>
          </div>
          <button type="button" aria-label="Sign out" title="Sign out" onClick={signOut} className="flex size-9 shrink-0 items-center justify-center rounded-[10px] text-faint transition hover:bg-surface hover:text-snow">
            <IconLogout className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
