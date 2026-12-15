"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import type { CheckResult } from "@/lib/setup-checks";
import { IconCheck, IconX } from "../icons";
import { PageHeader, Progress, Spinner, cx } from "../ui";

const PILL: Record<CheckResult["status"], { label: string; cls: string }> = {
  ok: { label: "Connected", cls: "ke-pill-blue" },
  warn: { label: "Almost", cls: "ke-pill-quiet text-snow" },
  missing: { label: "Not set", cls: "ke-pill-quiet" },
  error: { label: "Not working", cls: "ke-pill-danger" },
};

export function SetupChecklist() {
  const [checks, setChecks] = useState<CheckResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      setChecks((await api<{ checks: CheckResult[] }>("/api/dev/setup")).checks);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't run the checks.");
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    void run();
  }, [run]);

  const launch = checks?.filter((c) => c.need === "launch") ?? [];
  const done = launch.filter((c) => c.status === "ok").length;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 sm:py-10">
      <PageHeader kicker="Development" title="Connect KivoEdit" sub="Each service is tested live with the key in your .env — nothing is changed in any account, and keys never leave the server." />

      <div className="ke-card knit mt-6 p-5 text-[14px] text-snow">
        <p className="font-semibold">Fastest way: run this in a terminal in the KivoEdit folder</p>
        <code className="mt-2.5 block rounded-[12px] bg-white px-3.5 py-2.5 font-mono text-[13px] text-snow ring-1 ring-edge">npm run setup</code>
        <p className="mt-2.5 text-[13px] leading-relaxed text-fog">It asks for each key, tests it, and saves it only when it works. Then restart the app and the worker.</p>
      </div>

      <div className="mt-8 flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[14px] text-fog" aria-live="polite">
            {checks ? (
              <>
                <b className="font-semibold tabular-nums text-snow">{done}</b> of {launch.length} launch items connected
              </>
            ) : (
              "Checking…"
            )}
          </p>
          {checks && <Progress value={launch.length ? done / launch.length : 0} className="mt-2 max-w-xs" label="Launch items connected" />}
        </div>
        <button type="button" onClick={run} disabled={busy} className="inline-flex h-10 shrink-0 items-center gap-2 rounded-[12px] border border-edge-2 bg-white px-4 text-[14px] font-semibold text-snow transition hover:bg-surface active:scale-[0.98] disabled:opacity-50">
          {busy && <Spinner className="size-4 text-volt" />} Check again
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-4 rounded-[14px] bg-danger/10 px-3.5 py-2.5 text-[14px] text-[#b91c1c]">
          {error}
        </p>
      )}

      {(["launch", "optional"] as const).map((need) => (
        <section key={need} className="mt-6">
          <h2 className="ke-label mb-2.5">{need === "launch" ? "Needed to launch" : "Optional"}</h2>
          <ul className="ke-card divide-y divide-edge overflow-hidden">
            {(checks ?? []).filter((c) => c.need === need).map((c) => (
              <li key={c.id} className="flex gap-3 p-4 sm:p-5">
                <span className={cx("mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full", c.status === "ok" ? "bg-volt text-white" : c.status === "error" ? "bg-danger text-white" : "bg-surface text-faint ring-1 ring-edge")}>
                  {c.status === "ok" ? <IconCheck className="size-3.5" /> : c.status === "error" ? <IconX className="size-3.5" /> : <span className="size-1.5 rounded-full bg-current" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-snow">{c.name}</p>
                    <span className={cx("ke-pill h-6 px-2 text-[11px]", PILL[c.status].cls)}>{PILL[c.status].label}</span>
                  </div>
                  <p className="mt-1 text-[14px] leading-relaxed text-fog">{c.detail}</p>
                  {c.status !== "ok" && c.fix && <p className="mt-1 text-[13px] text-snow/80">→ {c.fix}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {c.envs.slice(0, 4).map((e) => (
                      <code key={e} className="rounded-[6px] bg-surface px-1.5 py-0.5 font-mono text-[11px] text-fog ring-1 ring-edge">
                        {e}
                      </code>
                    ))}
                    {c.envs.length > 4 && <span className="text-[11px] text-faint">+{c.envs.length - 4} more</span>}
                    {c.href && c.status !== "ok" && (
                      <a href={c.href} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex min-h-8 items-center text-[13px] font-semibold text-volt underline-offset-4 hover:underline">
                        Open →
                      </a>
                    )}
                  </div>
                </div>
              </li>
            ))}
            {!checks && (
              <li className="flex items-center gap-2 p-5 text-sm text-fog">
                <Spinner className="size-4 text-volt" /> Testing…
              </li>
            )}
          </ul>
        </section>
      ))}
    </div>
  );
}
