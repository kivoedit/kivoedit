"use client";
import { useRef, useState } from "react";
import { IconCheck, IconCopy, IconSpark } from "@/components/icons";
import { Spinner } from "@/components/ui";
import { api, ApiError } from "@/lib/client-api";
import type { CreatorToolId, CreatorToolResponse } from "@/lib/creator-tools-shared";

const PLACEHOLDERS: Record<CreatorToolId, string> = {
  "scriptwriter": "e.g. A guy tries to survive 24 hours in a haunted mall, funny ending…",
  "title-generator": "e.g. I edited 100 videos with AI and compared it to manual editing…",
  "viral-check": "Paste your idea, hook, title or full script…",
};

/** One Creator Tool: input in, scored/sectioned result out, copy per item. API re-checks entitlement. */
export function CreatorTool({ tool, name, admin, remaining: initialRemaining }: {
  tool: CreatorToolId; name: string; admin: boolean; remaining: number | null;
}) {
  const [input, setInput] = useState("");
  const [length, setLength] = useState<"short" | "long">("short");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreatorToolResponse | null>(null);
  const [remaining, setRemaining] = useState(initialRemaining);
  const [copied, setCopied] = useState<string | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  async function generate() {
    const t = input.trim();
    if (t.length < 3 || busy) return;
    setBusy(true); setError(null);
    try {
      const res = await api<CreatorToolResponse>(`/api/${tool}`, { body: { input: t, length } });
      setResult(res); setRemaining(res.remaining);
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally { setBusy(false); }
  }

  async function copy(key: string, text: string) {
    try { await navigator.clipboard.writeText(text); } catch { /* clipboard unavailable */ }
    setCopied(key); setTimeout(() => setCopied((c) => (c === key ? null : c)), 1800);
  }

  return (
    <div className="mx-auto w-full max-w-[880px]">
      <div className="hero-prompt">
        <label htmlFor={`${tool}-input`} className="sr-only">Your input for {name}</label>
        <textarea id={`${tool}-input`} value={input} onChange={(e) => setInput(e.target.value)} rows={4} maxLength={2000}
          placeholder={PLACEHOLDERS[tool]} className="hero-prompt-input" />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {tool === "scriptwriter" && (
            <div className="flex rounded-full border border-edge bg-white p-1 text-[13px] font-semibold">
              {(["short", "long"] as const).map((l) => (
                <button key={l} type="button" onClick={() => setLength(l)}
                  className={`rounded-full px-3.5 py-1.5 capitalize ${length === l ? "bg-volt text-white" : "text-fog"}`}>
                  {l === "short" ? "Short / Reel" : "Long video"}
                </button>
              ))}
            </div>
          )}
          <button type="button" onClick={generate} disabled={busy || input.trim().length < 3} className="btn btn-primary btn-md ml-auto">
            {busy ? <Spinner /> : <IconSpark className="size-4" />} {busy ? "Working…" : `Generate with ${name}`}
          </button>
        </div>
      </div>
      <p className="mt-3 text-center text-[13px] text-faint">
        {admin ? "Admin access — unlimited." : remaining !== null ? `${remaining} Creator Tools generations left this month.` : ""}
      </p>
      {error && <p role="alert" className="card mx-auto mt-6 max-w-[880px] px-5 py-4 text-center text-[14.5px] text-fog">{error}</p>}
      {result && (
        <div ref={resultsRef} className="mt-8 space-y-6 text-left">
          <p className="text-center text-[14px] font-semibold text-volt-deep">{result.matchedTo}</p>
          {result.sections.map((section, si) => (
            <section key={section.heading} className="card px-6 py-6 sm:px-8">
              <div className="flex items-center gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-volt font-display text-[14px] font-bold text-white">{si + 1}</span>
                <h2 className="font-display text-[20px] font-bold tracking-[-0.02em]">{section.heading}</h2>
              </div>
              <ul className="mt-4 space-y-3">
                {section.items.map((item, i) => {
                  const key = `${section.heading}-${i}`;
                  return (
                    <li key={key} className="flex items-start gap-3 rounded-2xl bg-surface px-4 py-3.5">
                      <div className="min-w-0 flex-1">
                        <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{item.text}</p>
                        {item.meta && <p className="mt-1 text-[13px] text-faint">{item.meta}</p>}
                        {(() => { const m = (item.meta ?? item.text).match(/(\d{1,3})\s*\/\s*100/); return m ? (
                          <div aria-hidden className="mt-2.5 h-1.5 w-full max-w-[260px] overflow-hidden rounded-full bg-night-5">
                            <div className="h-full rounded-full bg-volt" style={{ width: `${Math.min(100, Number(m[1]))}%` }} />
                          </div>) : null; })()}
                      </div>
                      <button type="button" onClick={() => copy(key, item.text)} aria-label="Copy"
                        className="btn btn-white btn-sm shrink-0">
                        {copied === key ? <IconCheck className="size-4 text-volt" /> : <IconCopy className="size-4" />}
                        {copied === key ? "Copied" : "Copy"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
