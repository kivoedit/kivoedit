"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client-api";
import { etaLabel, shortSeconds, stepText, type JobStatus, type Phase } from "@/lib/job-status";
import { Kivo } from "../brand/Kivo";
import { IconCheck } from "../icons";
import { Button, Spinner, cx } from "../ui";

/**
 * "Kivo is editing": an edit's phases as they run, each with what it is doing and how long it took, the time left
 * counting down between updates, and the crew member whose part is running (lib/job-status.ts). One component for
 * the first edit's screen and the chat.
 */

/** A status and when it arrived (the countdown runs from there). */
export interface LiveStatus {
  s: JobStatus;
  at: number;
}

const ASK_MS = 1500;
/** A hidden tab still asks, slowly, so it can say "Ready" in the tab title and notify. */
const ASK_HIDDEN_MS = 15_000;

/**
 * Ask for a job's status: every 1.5 s while the tab is in view, every 15 s while it's hidden, at once when it comes
 * back. Stops when the job is over. While hidden the tab title shows the progress; at the end, "✓ Ready" and a
 * notification (if allowed) until you come back.
 */
export function useJobStatus(jobId: string | null, on: { end?: (s: JobStatus) => void; planned?: () => void; name?: string }): LiveStatus | null {
  // Kept with the job it belongs to, so a new job never shows the last one's status.
  const [state, setState] = useState<(LiveStatus & { job: string }) | null>(null);
  const onRef = useRef(on);
  onRef.current = on;
  useEffect(() => {
    if (!jobId) return;
    let stopped = false;
    let busy = false;
    let over = false;
    let planned = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const base = document.title;
    const ask = async () => {
      if (stopped || busy || over) return;
      busy = true;
      clearTimeout(timer);
      try {
        const s = await api<JobStatus>(`/api/jobs/${jobId}`);
        if (stopped) return;
        setState({ s, at: Date.now(), job: jobId });
        if (s.planned && !planned) {
          planned = true;
          onRef.current.planned?.();
        }
        if (s.status === "done" || s.status === "failed") {
          over = true;
          signalEnd(s, base, onRef.current.name);
          onRef.current.end?.(s);
        } else if (document.hidden) document.title = `${Math.round(s.progress * 100)}% · ${base}`;
      } catch {
        /* asked again on the next tick */
      } finally {
        busy = false;
        if (!stopped && !over) timer = setTimeout(ask, document.hidden ? ASK_HIDDEN_MS : ASK_MS);
      }
    };
    const onVisible = () => {
      if (document.hidden || over) return;
      document.title = base;
      void ask();
    };
    void ask();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      if (!over) document.title = base;
    };
  }, [jobId]);
  return state && state.job === jobId ? state : null;
}

/** Told while the tab is hidden: "✓ Ready" in its title until you look, and a notification if you allowed them. */
function signalEnd(s: JobStatus, base: string, name = "Your video") {
  // A Stop was the person's own doing: nothing to tell them.
  if (!document.hidden || s.stopped) return;
  const ok = s.status === "done";
  document.title = `${ok ? "✓ Ready" : "Edit failed"} · ${base}`;
  const back = () => {
    if (document.hidden) return;
    document.title = base;
    document.removeEventListener("visibilitychange", back);
  };
  document.addEventListener("visibilitychange", back);
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    const n = new Notification(ok ? "Your video is ready" : "The edit didn't work", {
      body: ok ? `${name} is ready to watch.` : (s.error ?? "Open KivoEdit to try again."),
      icon: "/apple-touch-icon.png",
      tag: `kivo-${s.id}`,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    /* Some browsers only notify from a service worker. */
  }
}

/** Re-render every second while the tab is in view (the countdown and the running phase's clock). */
function useSecond(on: boolean) {
  const [, set] = useState(0);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => {
      if (!document.hidden) set((x) => x + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [on]);
}

/** The server's clock now: phase times are on it. */
const serverNow = (l: LiveStatus) => l.s.now + (Date.now() - l.at);

/** The time left as words, counted down since the status arrived ("About 2–3 min left"), or null. */
export function etaText(l: LiveStatus | null): string | null {
  if (!l?.s.eta) return null;
  const gone = (Date.now() - l.at) / 1000;
  const high = l.s.eta.high - gone;
  if (high < 8 && l.s.status === "running") return "Almost done";
  return etaLabel(Math.max(0, l.s.eta.low - gone), Math.max(8, high));
}

/** The time left in a few words, for small places ("2–3 min left", "under a minute"), or null. */
export function etaShort(l: LiveStatus | null): string | null {
  const t = etaText(l);
  if (!t) return null;
  if (t === "Almost done") return "almost done";
  if (t.startsWith("Less than")) return "under a minute";
  return t.replace(/^About /, "");
}

const running = (l: LiveStatus | null) => l?.s.phases.find((p) => p.state === "running") ?? null;

/** The running phase's name ("Final polish"), or the wait. */
export function runningLabel(l: LiveStatus | null): string | null {
  if (!l) return null;
  return l.s.status === "queued" ? "Waiting for a free editor" : (running(l)?.label ?? null);
}

/** What the edit is doing, in a few words: the running phase, or the wait. */
export const nowText = (l: LiveStatus | null): string | null => (l ? stepText(l.s) : null);

function headline(s: JobStatus): string {
  if (s.status === "queued") return "Waiting for a free editor";
  if (s.status === "done") return s.takes > 1 ? "Your videos are ready" : "Your video is ready";
  if (s.status === "failed") return s.stopped ? "Edit stopped" : "The edit didn't work";
  if (s.takes > 1) return `Kivo is editing ${s.shorts ? "Short" : "take"} ${s.take + 1} of ${s.takes}`;
  return s.kind === "generate" ? "Kivo is editing your video" : "Kivo is making your change";
}

function subline(l: LiveStatus): string {
  const s = l.s;
  if (s.status === "done") return "Opening it now…";
  const eta = etaText(l);
  if (s.status === "queued" && s.ahead > 0) return `${s.ahead} ${s.ahead === 1 ? "edit" : "edits"} ahead of yours${eta ? ` · ${eta}` : ""}`;
  return eta ?? "";
}

function took(p: Phase, now: number): string | null {
  if (p.start === undefined) return null;
  const ms = (p.end ?? now) - p.start;
  if (p.state === "done" && ms < 1000) return "<1 s";
  return shortSeconds(Math.max(0, ms / 1000));
}

function Bar({ value, className }: { value: number; className?: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className={cx("h-1.5 overflow-hidden rounded-full bg-night-4", className)} role="progressbar" aria-label="Progress" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full origin-left rounded-full bg-snow transition-transform duration-700 ease-out" style={{ transform: `scaleX(${Math.max(0.02, pct / 100)})` }} />
    </div>
  );
}

function PhaseIcon({ p, small }: { p: Phase; small?: boolean }) {
  const box = small ? "size-5" : "size-6";
  if (p.state === "done")
    return (
      <span className={cx("flex shrink-0 items-center justify-center rounded-full bg-snow text-white", box)}>
        <IconCheck className={small ? "size-3" : "size-3.5"} />
      </span>
    );
  if (p.state === "running")
    return (
      <span className={cx("flex shrink-0 items-center justify-center rounded-full border border-snow", box)}>
        <Spinner className={cx("text-snow", small ? "size-2.5" : "size-3")} />
      </span>
    );
  if (p.state === "stopped")
    return (
      <span className={cx("flex shrink-0 items-center justify-center rounded-full bg-[#e5484d] text-[11px] font-bold text-white", box)} aria-label="Stopped">
        !
      </span>
    );
  return <span className={cx("shrink-0 rounded-full border border-edge-2", box)} />;
}

function Phases({ l, small }: { l: LiveStatus; small?: boolean }) {
  const now = serverNow(l);
  return (
    <ol className={small ? "space-y-1.5" : "space-y-3"}>
      {l.s.phases.map((p) => {
        const t = took(p, now);
        return (
          <li key={p.id} className="flex items-start gap-3">
            <PhaseIcon p={p} small={small} />
            <div className="min-w-0 flex-1">
              <p
                className={cx(
                  small ? "text-[12.5px] leading-5" : "text-[14.5px] leading-6",
                  p.state === "running" ? "font-medium text-snow" : p.state === "pending" ? "text-faint/70" : "text-fog",
                )}
              >
                {p.label}
              </p>
              {p.detail && <p className={cx("truncate text-faint", small ? "text-[11.5px]" : "text-[12.5px]")}>{p.detail}</p>}
            </div>
            {t && <span className={cx("shrink-0 font-mono tabular-nums text-faint", small ? "text-[11px] leading-5" : "text-[12px] leading-6")}>{t}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** Offers to notify when it's ready, where the browser can (not on Android, which notifies only from a service worker). */
function NotifyMe() {
  const [perm, setPerm] = useState<NotificationPermission | "none">("none");
  useEffect(() => {
    if (typeof Notification === "undefined" || /Android/i.test(navigator.userAgent)) return;
    setPerm(Notification.permission);
  }, []);
  if (perm === "none" || perm === "denied") return null;
  if (perm === "granted") return <p className="text-[12.5px] text-faint">We&apos;ll notify you when it&apos;s ready.</p>;
  return (
    <button
      type="button"
      className="font-label rounded-full border border-edge-2 px-3 py-1.5 text-[12.5px] font-semibold text-snow transition hover:bg-night-3"
      onClick={() => void Notification.requestPermission().then(setPerm, () => undefined)}
    >
      Notify me when it&apos;s ready
    </button>
  );
}

/** Before the first status arrives. */
function Waiting({ small }: { small?: boolean }) {
  return (
    <p className={cx("flex items-center gap-2 text-fog", small ? "text-[12.5px]" : "justify-center text-[14.5px]")}>
      <Spinner className="size-3.5 text-snow" /> Getting the editor ready…
    </p>
  );
}

export function EditStatus({ status: l, variant, onStop }: { status: LiveStatus | null; variant: "full" | "card"; onStop?: () => Promise<void> }) {
  const over = l?.s.status === "done" || l?.s.status === "failed";
  const [stopping, setStopping] = useState(false);
  const stop = onStop
    ? async () => {
        setStopping(true);
        try {
          await onStop();
        } catch {
          setStopping(false);
        }
      }
    : null;
  // A new job on screen: its own Stop.
  const jobId = l?.s.id;
  useEffect(() => setStopping(false), [jobId]);
  useSecond(Boolean(l) && !over);
  const p = running(l);
  // Announced to screen readers when the phase changes, not every second.
  const said = l ? (l.s.status === "queued" ? "Waiting for a free editor" : (p?.label ?? headline(l.s))) : "";

  if (variant === "card") {
    return (
      <div className="mr-8 rounded-[18px] border border-edge bg-surface p-3.5">
        <p className="sr-only" aria-live="polite">
          {said}
        </p>
        {!l ? (
          <Waiting small />
        ) : (
          <>
            <div className="flex items-center gap-3">
              <Kivo character={l.s.mascot.character} mood={l.s.mascot.mood} dance={l.s.status === "running"} size={38} nap={false} tap={false} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-medium text-snow">{headline(l.s)}</p>
                <p className="truncate text-[12px] text-fog">{subline(l) || nowText(l) || " "}</p>
              </div>
              <span className="font-mono text-[12px] tabular-nums text-fog">{Math.round(l.s.progress * 100)}%</span>
            </div>
            <Bar value={l.s.progress} className="mt-3" />
            {l.s.phases.length > 0 && (
              <div className="mt-3">
                <Phases l={l} small />
              </div>
            )}
            {stop && !over && (
              <div className="mt-3 flex justify-end">
                <StopButton stopping={stopping} onClick={stop} />
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="w-full max-w-sm text-snow">
      <p className="sr-only" aria-live="polite">
        {said}
      </p>
      {!l ? (
        <Waiting />
      ) : (
        <>
          <div className="flex flex-col items-center text-center">
            <Kivo character={l.s.mascot.character} mood={l.s.mascot.mood} dance={l.s.status === "running"} size={96} nap={false} />
            <p className="mt-3 text-[24px] font-bold tracking-[-0.02em]">{headline(l.s)}</p>
            <p className="mt-1 min-h-5 text-[14.5px] text-fog">{subline(l)}</p>
          </div>
          <div className="mt-6 flex items-center gap-3">
            <Bar value={l.s.progress} className="flex-1" />
            <span className="w-9 text-right font-mono text-[12px] tabular-nums text-faint">{Math.round(l.s.progress * 100)}%</span>
          </div>
          <div className="mt-6">
            <Phases l={l} />
          </div>
          {!over && (
            <div className="mt-7 flex flex-col items-center gap-2 text-center">
              {(l.s.eta?.high ?? 0) > 60 && <NotifyMe />}
              <p className="text-[13px] text-faint">You can leave this page. Kivo keeps editing.</p>
              {stop && <StopButton stopping={stopping} onClick={stop} />}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Stop the edit: it ends within a few seconds and is refunded (lib/job-stop.ts). */
function StopButton({ stopping, onClick }: { stopping: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={stopping}
      className="font-label inline-flex h-8 items-center gap-1.5 rounded-full border border-edge bg-white px-3 text-[12.5px] font-semibold text-fog transition hover:border-edge-2 hover:text-snow disabled:opacity-60"
    >
      {stopping ? <Spinner className="size-3" /> : <span aria-hidden className="size-2.5 rounded-[3px] bg-current" />}
      {stopping ? "Stopping…" : "Stop"}
    </button>
  );
}

/** The first edit failed: what happened, in plain words, and Try again. Failed edits are always refunded. */
export function EditFailed({ message, onRetry, busy, canRetry }: { message: string | null; onRetry: () => void; busy: boolean; canRetry: boolean }) {
  const text = message ?? "Something went wrong while editing.";
  // Stopped on purpose (lib/job-stop.ts): nothing went wrong, so no "oops".
  const stopped = /^You stopped/.test(text);
  return (
    <div className="flex max-w-md flex-col items-center text-center text-snow">
      <Kivo mood={stopped ? "idle" : "oops"} size={96} nap={false} />
      <p className="mt-3 text-[24px] font-bold tracking-[-0.02em]">{stopped ? "Edit stopped" : <>The edit didn&apos;t work</>}</p>
      <p className="mt-2 whitespace-pre-line text-[15px] text-fog">
        {text}
        {/charged/i.test(text) ? "" : " You weren't charged."}
      </p>
      <Button className="mt-6 rounded-full" onClick={onRetry} disabled={busy || !canRetry}>
        {busy && <Spinner />} {stopped ? "Start it again" : "Try again"}
      </Button>
    </div>
  );
}
