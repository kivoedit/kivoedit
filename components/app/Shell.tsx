"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useRef, useState, type CSSProperties } from "react";
import { authClient } from "@/lib/auth-client";
import { TRIAL } from "@/lib/plans";
import { Logo, LogoMark } from "../art";
import { IconCard, IconChevronLeft, IconFolder, IconHome, IconLogout, IconPlug, IconPlus, IconSearch, IconSpark, IconX } from "../icons";
import { Progress, cx } from "../ui";
import { openPaywall, PaywallHost } from "./Paywall";
import { useDialog } from "./useDialog";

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
  /**
   * trial: the $1 trial, held to its own few videos until the plan's first paid month. none: no plan (there's no free
   * one), so nothing to make until the trial or a plan starts.
   */
  period: "none" | "month" | "trial";
}

/** What's left, in words, for the small usage chips: no plan has nothing left, only the trial to start. */
const leftLabel = (user: ShellUser) => (user.period === "none" ? `Start for $${TRIAL.price}` : user.period === "trial" ? "left in your trial" : "left this month");

type SetupGap = { key: string; what: string; fix: string; href?: string };

const rise = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

/** How much of the plan is used, 0 to 1. */
const usedShare = (user: ShellUser) => (user.limit ? (user.limit - user.remaining) / user.limit : 0);

/** Signs out, clears the signed-in hint that cached pages read (proxy.ts), and goes to the home page. */
function useSignOut() {
  const router = useRouter();
  return async () => {
    await authClient.signOut();
    document.cookie = "kivo_in=; Max-Age=0; path=/";
    router.push("/");
    router.refresh();
  };
}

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
        {user.period === "none" ? (
          <span className="font-semibold text-snow">{leftLabel(user)}</span>
        ) : (
          <span>
            <b className="font-semibold tabular-nums text-snow">{user.remaining}</b> of {user.limit} {leftLabel(user)}
          </span>
        )}
        <span className="rounded-full bg-night-4 px-2 py-0.5 text-[12px] font-semibold text-snow">{user.plan}</span>
      </Link>
      <span className="anim-tile" style={rise(280)}>
        <Avatar user={user} className="size-9" />
      </span>
    </div>
  );
}

export function Shell({ user, children, setup = [] }: { user: ShellUser; children: React.ReactNode; setup?: SetupGap[] }) {
  const [account, setAccount] = useState(false);
  const closeAccount = useCallback(() => setAccount(false), []);
  const path = usePathname();
  const editor = path.startsWith("/app/p/");
  return (
    <div className="flex min-h-dvh bg-canvas text-snow">
      {/* Ref 02: an icon rail on desktop. Phones get the tab bar along the bottom instead. */}
      <aside className="fixed inset-y-0 left-0 z-50 hidden w-[68px] border-r border-edge bg-white lg:block">
        <Sidebar user={user} path={path} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[68px]">
        {/* Phones: the logo and what's left of the plan. The editor has its own header (with Back) and needs the room. */}
        {!editor && (
          <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-edge bg-white/85 pl-4 pr-3 backdrop-blur-xl lg:hidden">
            <Logo href="/app" />
            <Link href="/app/billing" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-edge bg-white px-3 text-[13px] text-fog">
              {user.period === "none" ? (
                <b className="font-semibold text-snow">{leftLabel(user)}</b>
              ) : (
                <>
                  <b className="font-semibold tabular-nums text-snow">{user.remaining}</b>
                  {leftLabel(user)}
                </>
              )}
            </Link>
          </div>
        )}
        <SetupBanner gaps={setup} />
        {!editor && <TopBar path={path} user={user} />}
        <main id="main" tabIndex={-1} className={cx("relative isolate min-w-0 flex-1 outline-none", !editor && "pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0")}>
          {children}
        </main>
      </div>
      {/* The editor keeps the bottom of a phone for its chat box. */}
      {!editor && <TabBar user={user} path={path} onAccount={() => setAccount(true)} />}
      {account && <AccountSheet user={user} onClose={closeAccount} />}
      <PaywallHost />
    </div>
  );
}

const isActive = (href: string, path: string, exact?: boolean) => (exact ? path === href : path.startsWith(href) || (href === "/app/projects" && path.startsWith("/app/p/")));

/**
 * Phones: the app's places along the bottom, where a thumb reaches (Home, Projects, a big New, Connections, You).
 * Below lg only, and not in the editor (the editor keeps the bottom of a phone for its chat box).
 */
function TabBar({ user, path, onAccount }: { user: ShellUser; path: string; onAccount: () => void }) {
  const tab = "flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition";
  return (
    <nav aria-label="App" className="glass fixed inset-x-0 bottom-0 z-40 border-t border-edge bg-white/92 pb-[env(safe-area-inset-bottom)] lg:hidden">
      <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-1">
        {[NAV[0]!, NAV[1]!].map((n) => (
          <Link key={n.href} href={n.href} aria-current={isActive(n.href, path, n.exact) ? "page" : undefined} className={cx(tab, isActive(n.href, path, n.exact) ? "text-snow" : "text-faint")}>
            <n.icon className="size-[22px]" />
            {n.label}
          </Link>
        ))}
        <Link href="/app" aria-label="New video" className="mx-auto flex size-12 items-center justify-center rounded-full bg-deep text-white shadow-[0_10px_24px_-10px_rgb(0_117_253/0.6)] transition active:scale-95">
          <IconPlus className="size-[22px]" />
        </Link>
        <Link href={NAV[2]!.href} aria-current={isActive(NAV[2]!.href, path) ? "page" : undefined} className={cx(tab, isActive(NAV[2]!.href, path) ? "text-snow" : "text-faint")}>
          <IconPlug className="size-[22px]" />
          Connect
        </Link>
        <button type="button" onClick={onAccount} aria-haspopup="dialog" className={cx(tab, path.startsWith("/app/billing") ? "text-snow" : "text-faint")}>
          <Avatar user={user} className="size-[26px] text-[11px] ring-1" />
          You
        </button>
      </div>
    </nav>
  );
}

/** Phones: your plan, Upgrade and Sign out, in a sheet from the bottom (the drawer's old contents). */
function AccountSheet({ user, onClose }: { user: ShellUser; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const signOut = useSignOut();
  useDialog(true, false, panel, onClose);
  return (
    <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Your account">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div ref={panel} tabIndex={-1} className="sheet-up absolute inset-x-0 bottom-0 rounded-t-[24px] bg-white px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-24px_60px_-24px_rgb(12_12_12/0.35)] outline-none">
        <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-night-4" />
        <div className="flex items-center gap-3">
          <Avatar user={user} className="size-11" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold">{user.name || "You"}</p>
            <p className="truncate text-[13px] text-faint">{user.email}</p>
          </div>
          <button type="button" onClick={onClose} className="flex size-10 items-center justify-center rounded-full text-fog transition hover:bg-surface" aria-label="Close">
            <IconX className="size-4" />
          </button>
        </div>
        <Link href="/app/billing" onClick={onClose} className="mt-4 block rounded-[16px] border border-edge bg-surface p-3.5">
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-medium text-fog">{user.period === "none" ? user.plan : `${user.plan} plan`}</span>
            <span className="font-semibold tabular-nums text-snow">{user.period === "none" ? leftLabel(user) : `${user.remaining} / ${user.limit} left`}</span>
          </div>
          {user.period !== "none" && <Progress value={usedShare(user)} className="mt-2.5" />}
          <p className="mt-2 text-[12px] text-faint">{user.period === "month" ? "Videos this month" : user.period === "trial" ? "Trial videos" : `The $${TRIAL.price} trial`} · Plan &amp; billing</p>
        </Link>
        <div className="mt-3 grid gap-2">
          {user.plan !== "Pro" && (
            <button
              type="button"
              onClick={() => {
                onClose();
                openPaywall({ reason: "upgrade" });
              }}
              className="flex h-12 items-center justify-center gap-2 rounded-[14px] border border-edge bg-white text-[15px] font-semibold"
            >
              <IconSpark className="size-4" /> {user.period === "none" ? `Start for $${TRIAL.price}` : "Upgrade"}
            </button>
          )}
          <button type="button" onClick={signOut} className="flex h-12 items-center justify-center gap-2 rounded-[14px] text-[15px] font-medium text-fog transition hover:bg-surface hover:text-snow">
            <IconLogout className="size-4" /> Sign out
          </button>
        </div>
      </div>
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

/** Ref 02 rail tile (desktop only: phones have the tab bar). */
const tile = "anim-tile flex size-10 items-center justify-center rounded-[12px] text-[14px] transition duration-150";

function Sidebar({ user, path }: { user: ShellUser; path: string }) {
  const signOut = useSignOut();
  const usageLabel = user.period === "none" ? `No plan: start the $${TRIAL.price} trial` : `${user.remaining} of ${user.limit} ${user.period === "month" ? "videos left this month" : "trial videos left"}`;

  return (
    <div className="flex h-full flex-col items-center py-4">
      {/* Ref 02's white logo tile. */}
      <Link href="/app" aria-label="KivoEdit home" className="anim-tile grid size-10 place-items-center rounded-[12px] bg-white shadow-nav" style={rise(40)}>
        <LogoMark className="size-[72%]" />
      </Link>

      <Link href="/app" title="New video" className={cx(tile, "btn-primary mt-6 font-semibold text-white")} style={rise(80)}>
        <IconPlus className="size-[18px]" />
        <span className="sr-only">New video</span>
      </Link>

      <nav aria-label="App" className="mt-5 flex flex-col items-center space-y-1.5">
        {NAV.map((n, i) => {
          const active = isActive(n.href, path, n.exact);
          return (
            <Link
              key={n.href}
              href={n.href}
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
              <span className="sr-only">{n.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col items-center space-y-2">
        <Link href="/app/billing" title={usageLabel} aria-label={usageLabel} className="anim-tile flex size-10 items-center justify-center rounded-full transition hover:bg-surface" style={rise(320)}>
          <UsageRing used={usedShare(user)} remaining={user.remaining} />
        </Link>

        {user.plan !== "Pro" && (
          <button
            type="button"
            title={user.period === "none" ? `Start for $${TRIAL.price}` : "Upgrade"}
            onClick={() => openPaywall({ reason: "upgrade" })}
            style={rise(360)}
            className={cx(tile, "border border-edge bg-white font-semibold text-snow hover:bg-surface")}
          >
            <IconSpark className="size-4 text-snow" />
            <span className="sr-only">{user.period === "none" ? `Start for $${TRIAL.price}` : "Upgrade"}</span>
          </button>
        )}

        <div className="anim-tile flex flex-col items-center gap-1.5 py-1.5" style={rise(400)}>
          <Avatar user={user} className="size-9" />
          <button type="button" aria-label="Sign out" title="Sign out" onClick={signOut} className="flex size-9 shrink-0 items-center justify-center rounded-[10px] text-faint transition hover:bg-surface hover:text-snow">
            <IconLogout className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
