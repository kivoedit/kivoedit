"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useRef, useState, type CSSProperties } from "react";
import { authClient } from "@/lib/auth-client";
import { TRIAL } from "@/lib/plans";
import { Logo, LogoMark } from "../art";
import { IconArrowRight, IconCard, IconCaptions, IconChat, IconWave, IconChevronLeft, IconHome, IconLogout, IconPlus, IconSearch, IconSpark, IconX } from "../icons";
import { Progress, cx } from "../ui";
import { openPaywall, PaywallHost } from "./Paywall";
import { useDialog } from "./useDialog";

/** Studio nav: tools only, everything inside the Studio shell. Video editing is hidden from
 * studio UI (routes/code stay alive); marketing tool pages remain for SEO/paywall. */
const NAV = [
  { href: "/app", label: "Tools home", icon: IconHome, exact: true },
  { href: "/app/caption-ai", label: "Caption AI", icon: IconCaptions },
  { href: "/app/scriptwriter", label: "AI Scriptwriter", icon: IconSpark },
  { href: "/app/title-generator", label: "Title Generator", icon: IconChat },
  { href: "/app/viral-check", label: "Viral Check", icon: IconWave },
  { href: "/app/billing", label: "Plan & billing", icon: IconCard },
];

/** Breadcrumb names for the top bar. */
const PAGES: Array<[string, string]> = [
  ["/app/caption-ai", "Caption AI"],
  ["/app/scriptwriter", "AI Scriptwriter"],
  ["/app/title-generator", "Title Generator"],
  ["/app/viral-check", "Viral Check"],
  ["/app/billing", "Plan & billing"],
  ["/app/setup", "Setup"],
  ["/app/admin/reviews", "Reviews"],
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
  /** Founder access (Pro, while checkout is off) or an invited tester (the trial plan's limits, while checkout is off). */
  access?: "founder" | "beta";
}

/** What's left, in words, for the small usage chips: no plan has nothing left, only the trial to start. */
const leftLabel = (user: ShellUser) => (user.period === "none" ? `Start for $${TRIAL.price}` : user.period === "trial" ? "left in your trial" : "left this month");
/** The plan's name as the account shows it ("Creator · beta"). */
const planLabel = (user: ShellUser) => (user.access === "founder" ? `${user.plan} · founder` : user.access === "beta" ? `${user.plan} · beta` : user.plan);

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
      <span className="ke-pill ke-pill-ink h-5 px-2 text-[10.5px] uppercase tracking-[0.04em]">Dev setup</span>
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
      <Link href="/app/setup" className="font-semibold text-volt underline underline-offset-2">
        Open the setup checklist
      </Link>
      <button type="button" onClick={() => setHidden(true)} className="ke-icon-btn ke-hit relative ml-auto size-8" aria-label="Hide setup notes">
        <IconX className="size-3.5" />
      </button>
    </div>
  );
}

function Avatar({ user, className }: { user: ShellUser; className?: string }) {
  const initial = (user.name || user.email).trim().charAt(0).toUpperCase();
  return (
    <span aria-hidden className={cx("flex shrink-0 items-center justify-center rounded-full bg-deep font-display text-[14px] font-bold text-white ring-2 ring-white shadow-[0_4px_12px_-4px_rgb(21_26_58/0.4)]", className)}>
      {initial}
    </span>
  );
}

/**
 * How much of the plan is left, as a pill: the count, a thin bar and the plan's name. With no plan, the pill is the
 * way in: "Start for $1", in knit blue.
 */
function UsageChip({ user, compact = false }: { user: ShellUser; compact?: boolean }) {
  if (user.period === "none") {
    return (
      <Link href="/app/billing" className={cx("btn-glow inline-flex shrink-0 items-center gap-1.5 rounded-full bg-volt font-semibold text-white", compact ? "h-9 px-3.5 text-[13px]" : "h-10 px-4 text-[13.5px]")}>
        <IconSpark className="size-3.5" /> {leftLabel(user)}
      </Link>
    );
  }
  const low = user.remaining <= Math.max(1, Math.round(user.limit * 0.15));
  return (
    <Link
      href="/app/billing"
      aria-label={`${user.remaining} of ${user.limit} generations ${leftLabel(user)}, ${planLabel(user)} plan. Plan and billing`}
      className={cx(
        "inline-flex shrink-0 items-center gap-2.5 rounded-full border border-edge bg-white text-[13px] text-fog shadow-[0_1px_2px_rgb(21_26_58/0.04)] transition hover:border-edge-2 hover:text-snow",
        compact ? "h-9 pl-3 pr-1.5" : "h-10 pl-3.5 pr-1.5",
      )}
    >
      <span className="flex flex-col gap-1">
        <span className="leading-none">
          <b className={cx("font-semibold tabular-nums", low ? "text-volt" : "text-snow")}>{user.remaining}</b>
          <span className="text-faint">/{user.limit}</span> {compact ? "left" : leftLabel(user)}
        </span>
        <span aria-hidden className="ke-progress h-[3px] w-full" style={{ "--v": Math.max(0.02, 1 - usedShare(user)) } as CSSProperties}>
          <i />
        </span>
      </span>
      {!compact && <span className="ke-pill ke-pill-quiet h-7 text-snow">{planLabel(user)}</span>}
    </Link>
  );
}

/**
 * The desktop top bar: back and forward, where you are, a search over the tools and how much of the plan is left.
 * Not on the editor, which has its own toolbar.
 */
function TopBar({ path, user }: { path: string; user: ShellUser }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const page = PAGES.find(([p]) => path.startsWith(p))?.[1];
  return (
    <div className="sticky top-0 z-30 hidden h-16 items-center gap-3 border-b border-edge bg-white/85 px-6 backdrop-blur-xl lg:flex">
      <div className="anim-tile flex items-center gap-0.5" style={rise(120)}>
        <button type="button" onClick={() => router.back()} className="ke-icon-btn" aria-label="Back">
          <IconChevronLeft className="size-4" />
        </button>
        <button type="button" onClick={() => router.forward()} className="ke-icon-btn" aria-label="Forward">
          <IconChevronLeft className="size-4 rotate-180" />
        </button>
      </div>
      <nav aria-label="Breadcrumb" className="anim-tile flex min-w-0 items-center gap-2 text-[14px]" style={rise(160)}>
        {page ? (
          <>
            <Link href="/app" className="rounded-md text-faint transition hover:text-snow">
              Home
            </Link>
            <span aria-hidden className="text-edge-2">
              /
            </span>
            <span aria-current="page" className="truncate font-semibold text-snow">
              {page}
            </span>
          </>
        ) : (
          <span aria-current="page" className="font-semibold text-snow">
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
          router.push(`/app${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
        }}
      >
        <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search tools…"
          aria-label="Search tools"
          className="ke-field h-10 rounded-full border-edge bg-surface pl-10 pr-4 focus:bg-white [&::-webkit-search-cancel-button]:hidden"
        />
      </form>
      <span className="anim-tile" style={rise(240)}>
        <UsageChip user={user} />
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
    <div className="ke-app flex min-h-dvh text-snow">
      {/* Desktop: an icon rail. Phones get the tab bar along the bottom instead. */}
      <aside className="fixed inset-y-0 left-0 z-50 hidden w-[76px] border-r border-edge bg-white lg:block">
        <Sidebar user={user} path={path} onAccount={() => setAccount(true)} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[76px]">
        {/* Phones: the logo and what's left of the plan. The editor has its own header (with Back) and needs the room. */}
        {!editor && (
          <div className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-edge bg-white/90 pl-3 pr-3 backdrop-blur-xl lg:hidden">
            <Logo href="/app" />
            <UsageChip user={user} compact />
          </div>
        )}
        <SetupBanner gaps={setup} />
        {!editor && <TopBar path={path} user={user} />}
        <main id="main" tabIndex={-1} className={cx("relative isolate min-w-0 flex-1 outline-none", !editor && "pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0")}>
          {children}
        </main>
      </div>
      {/* The editor keeps the bottom of a phone for its chat box. */}
      {!editor && <TabBar user={user} path={path} onAccount={() => setAccount(true)} open={account} />}
      {account && <AccountSheet user={user} onClose={closeAccount} />}
      <PaywallHost />
    </div>
  );
}

const isActive = (href: string, path: string, exact?: boolean) => (exact ? path === href : path.startsWith(href));

/**
 * Phones and tablets: the app's places along the bottom, where a thumb reaches (Tools home, Caption AI, a round New,
 * Scriptwriter, You). Not in the editor (the editor keeps the bottom of a phone for its chat box).
 */
function TabBar({ user, path, onAccount, open }: { user: ShellUser; path: string; onAccount: () => void; open: boolean }) {
  const youActive = path.startsWith("/app/billing");
  return (
    <nav aria-label="App" className="fixed inset-x-0 bottom-0 z-40 border-t border-edge bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_30px_-24px_rgb(21_26_58/0.35)] backdrop-blur-xl lg:hidden">
      <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-1">
        {[NAV[0]!, NAV[1]!].map((n) => (
          <Link key={n.href} href={n.href} aria-current={isActive(n.href, path, n.exact) ? "page" : undefined} className="ke-tab">
            <n.icon className="size-[22px]" />
            {n.label}
          </Link>
        ))}
        <Link href="/app/caption-ai" aria-label="New caption" className="btn-glow mx-auto flex size-12 items-center justify-center rounded-full bg-volt text-white shadow-[0_12px_24px_-10px_rgb(52_97_209/0.75)]">
          <IconPlus className="size-[22px]" />
        </Link>
        <Link href={NAV[2]!.href} aria-current={isActive(NAV[2]!.href, path) ? "page" : undefined} className="ke-tab">
          <IconSpark className="size-[22px]" />
          Script
        </Link>
        <button type="button" onClick={onAccount} aria-haspopup="dialog" aria-expanded={open} aria-current={youActive ? "page" : undefined} className="ke-tab">
          <Avatar user={user} className={cx("size-[26px] text-[11px] ring-1", youActive && "ring-2 ring-volt")} />
          You
        </button>
      </div>
    </nav>
  );
}

/**
 * Your account: who you are, your plan and what's left, Upgrade (or Start for $1), Plan & billing and Sign out. A sheet
 * from the bottom on phones; a card beside the rail on desktop.
 */
function AccountSheet({ user, onClose }: { user: ShellUser; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const signOut = useSignOut();
  useDialog(true, false, panel, onClose);
  const pro = user.plan === "Pro";
  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Your account">
      <div className="ke-fade absolute inset-0 bg-[rgb(21_26_58/0.28)] lg:bg-transparent" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        style={{ "--origin": "0 100%" } as CSSProperties}
        className="sheet-up absolute inset-x-0 bottom-0 rounded-t-[28px] bg-white px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-24px_60px_-24px_rgb(21_26_58/0.4)] outline-none lg:inset-x-auto lg:bottom-4 lg:left-[88px] lg:w-[340px] lg:rounded-[24px] lg:border lg:border-edge lg:p-4 lg:shadow-[0_1px_2px_rgb(21_26_58/0.06),0_24px_56px_-22px_rgb(21_26_58/0.32)]"
      >
        <div aria-hidden className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-night-5 lg:hidden" />
        <div className="flex items-center gap-3">
          <Avatar user={user} className="size-11 text-[17px]" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold">{user.name || "You"}</p>
            <p className="truncate text-[13px] text-faint">{user.email}</p>
          </div>
          <button type="button" onClick={onClose} className="ke-icon-btn ke-hit relative size-10 rounded-full" aria-label="Close">
            <IconX className="size-4" />
          </button>
        </div>
        <Link href="/app/billing" onClick={onClose} className="group mt-4 block rounded-[20px] border border-edge bg-surface p-4 transition hover:border-edge-2">
          <div className="flex items-center justify-between gap-3 text-[13px]">
            <span className="font-semibold text-snow">{user.period === "none" ? "No plan yet" : `${planLabel(user)} plan`}</span>
            <span className="font-semibold tabular-nums text-snow">{user.period === "none" ? leftLabel(user) : `${user.remaining} / ${user.limit} left`}</span>
          </div>
          {user.period !== "none" && <Progress value={1 - usedShare(user)} className="mt-3" label="Generations left" />}
          <p className="mt-2.5 flex items-center justify-between text-[12.5px] text-faint">
            <span>{user.period === "month" ? "Generations this month" : user.period === "trial" ? "Trial generations" : `The $${TRIAL.price} trial: ${TRIAL.days} days`}</span>
            <span className="inline-flex items-center gap-1 font-medium text-fog transition group-hover:text-snow">
              Plan &amp; billing <IconArrowRight className="size-3" />
            </span>
          </p>
        </Link>
        <div className="mt-3 grid gap-2">
          {!pro && (
            <button
              type="button"
              data-primary="true"
              onClick={() => {
                onClose();
                openPaywall({ reason: "upgrade" });
              }}
              className="btn-glow flex h-12 items-center justify-center gap-2 rounded-[14px] bg-volt text-[15px] font-semibold text-white"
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

/** How much of the plan is left, as a ring: the compact form of the usage chip for the icon rail. */
function UsageRing({ left, remaining }: { left: number; remaining: number }) {
  const r = 16;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative flex size-11 items-center justify-center">
      <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="20" cy="20" r={r} fill="none" strokeWidth="3" className="stroke-night-4" />
        <circle cx="20" cy="20" r={r} fill="none" strokeWidth="3" strokeLinecap="round" className="stroke-volt transition-[stroke-dashoffset] duration-700" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0.02, Math.min(1, left)))} />
      </svg>
      <span className="text-[12px] font-semibold tabular-nums text-snow">{remaining}</span>
    </span>
  );
}

/** The desktop rail: logo, New, the places, then what's left of the plan, Upgrade and your account. */
function Sidebar({ user, path, onAccount }: { user: ShellUser; path: string; onAccount: () => void }) {
  const usageLabel = user.period === "none" ? `No plan: start the $${TRIAL.price} trial` : `${user.remaining} of ${user.limit} ${user.period === "month" ? "generations left this month" : "trial generations left"}`;
  const pro = user.plan === "Pro";
  const upgradeLabel = user.period === "none" ? `Start for $${TRIAL.price}` : "Upgrade";

  return (
    <div className="flex h-full flex-col items-center py-4">
      <Link href="/app" aria-label="KivoEdit home" className="anim-tile grid size-11 place-items-center rounded-[14px] bg-white shadow-nav" style={rise(40)}>
        <LogoMark className="size-[74%]" />
      </Link>

      <Link href="/app/caption-ai" className="ke-tip btn-glow anim-tile mt-6 flex size-11 items-center justify-center rounded-[14px] bg-volt text-white" style={rise(80)}>
        <IconPlus className="size-5" />
        <span className="sr-only">New caption</span>
        <span aria-hidden className="ke-tip-text">New caption</span>
      </Link>

      <nav aria-label="App" className="mt-5 flex flex-col items-center gap-1.5">
        {NAV.map((n, i) => {
          const active = isActive(n.href, path, n.exact);
          return (
            <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined} style={rise(120 + i * 40)} className="ke-rail-item ke-tip anim-tile">
              <n.icon className="size-[19px] shrink-0" />
              <span className="sr-only">{n.label}</span>
              <span aria-hidden className="ke-tip-text">
                {n.label}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col items-center gap-2">
        <Link href="/app/billing" aria-label={usageLabel} className="ke-tip anim-tile flex size-11 items-center justify-center rounded-full transition hover:bg-surface" style={rise(320)}>
          <UsageRing left={user.period === "none" ? 0 : 1 - usedShare(user)} remaining={user.remaining} />
          <span aria-hidden className="ke-tip-text">
            {usageLabel}
          </span>
        </Link>

        {!pro && (
          <button type="button" onClick={() => openPaywall({ reason: "upgrade" })} style={rise(360)} className="ke-rail-item ke-tip anim-tile border border-edge bg-white text-snow">
            <IconSpark className="size-[18px]" />
            <span className="sr-only">{upgradeLabel}</span>
            <span aria-hidden className="ke-tip-text">
              {upgradeLabel}
            </span>
          </button>
        )}

        <button type="button" onClick={onAccount} aria-haspopup="dialog" className="ke-tip anim-tile mt-1 rounded-full" style={rise(400)}>
          <Avatar user={user} className="size-10" />
          <span className="sr-only">Your account</span>
          <span aria-hidden className="ke-tip-text">
            Your account
          </span>
        </button>
      </div>
    </div>
  );
}
