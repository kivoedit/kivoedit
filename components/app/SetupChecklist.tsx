"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client-api";
import type { CheckResult } from "@/lib/setup-checks";
import { IconCheck, IconX } from "../icons";
import { Spinner, cx } from "../ui";

const PILL: Record<CheckResult["status"], { label: string; cls: string }> = {
  ok: { label: "Connected", cls: "bg-success/15 text-success" },
  warn: { label: "Almost", cls: "bg-night-4 text-snow" },
  missing: { label: "Not set", cls: "bg-night-3 text-fog" },
  error: { label: "Not working", cls: "bg-danger/15 text-danger" },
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
    <div className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
      <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">Development</p>
      <h1 className="mt-2 text-[32px] font-medium tracking-[-0.03em] text-snow">Connect KivoEdit</h1>
      <p className="mt-2 max-w-xl text-[15px] text-fog">Each service is tested live with the key in your .env — nothing is changed in any account, and keys never leave the server.</p>

      <div className="mt-6 rounded-2xl border border-edge bg-surface p-4 text-[14px] text-snow">
        <p className="font-semibold">Fastest way: run this in a terminal in the KivoEdit folder</p>
        <code className="mt-2 block rounded-lg bg-night px-3 py-2 font-mono text-[13px] text-snow ring-1 ring-edge">npm run setup</code>
        <p className="mt-2 text-[13px] text-fog">It asks for each key, tests it, and saves it only when it works. Then restart the app and the worker.</p>
      </div>

      <div className="mt-8 flex items-center justify-between">
        <p className="text-sm text-fog">{checks ? `${done} of ${launch.length} launch items connected` : "Checking…"}</p>
        <button type="button" onClick={run} disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-[14px] border border-edge-2 bg-night px-4 text-sm font-semibold text-snow transition hover:bg-night-3 disabled:opacity-50">
          {busy && <Spinner className="size-4" />} Check again
        </button>
      </div>
      {error && <p className="mt-4 rounded-xl bg-danger/15 px-3 py-2 text-sm text-danger">{error}</p>}

      {(["launch", "optional"] as const).map((need) => (
        <section key={need} className="mt-6">
          <h2 className="mb-2 text-[13px] font-semibold text-fog">{need === "launch" ? "Needed to launch" : "Optional"}</h2>
          <ul className="divide-y divide-edge overflow-hidden rounded-2xl border border-edge bg-night-2">
            {(checks ?? []).filter((c) => c.need === need).map((c) => (
              <li key={c.id} className="flex gap-3 p-4">
                <span className={cx("mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full", c.status === "ok" ? "bg-success/15 text-success" : c.status === "error" ? "bg-danger/15 text-danger" : "bg-night-3 text-faint")}>
                  {c.status === "ok" ? <IconCheck className="size-3.5" /> : c.status === "error" ? <IconX className="size-3.5" /> : <span className="size-1.5 rounded-full bg-current" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-snow">{c.name}</p>
                    <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold", PILL[c.status].cls)}>{PILL[c.status].label}</span>
                  </div>
                  <p className="mt-1 text-[14px] text-fog">{c.detail}</p>
                  {c.status !== "ok" && c.fix && <p className="mt-1 text-[13px] text-snow/80">→ {c.fix}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {c.envs.slice(0, 4).map((e) => (
                      <code key={e} className="rounded-md bg-night-3 px-1.5 py-0.5 font-mono text-[11px] text-fog">
                        {e}
                      </code>
                    ))}
                    {c.envs.length > 4 && <span className="text-[11px] text-faint">+{c.envs.length - 4} more</span>}
                    {c.href && c.status !== "ok" && (
                      <a href={c.href} target="_blank" rel="noopener noreferrer" className="ml-auto text-[13px] font-semibold text-snow underline-offset-4 hover:underline">
                        Open →
                      </a>
                    )}
                  </div>
                </div>
              </li>
            ))}
            {!checks && (
              <li className="flex items-center gap-2 p-4 text-sm text-fog">
                <Spinner className="size-4" /> Testing…
              </li>
            )}
          </ul>
        </section>
      ))}
    </div>
  );
}
