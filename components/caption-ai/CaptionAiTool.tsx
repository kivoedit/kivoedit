"use client";
import { useRef, useState } from "react";
import { IconCheck, IconCopy, IconSpark } from "@/components/icons";
import { Spinner, cx } from "@/components/ui";
import { api, ApiError } from "@/lib/client-api";
import {
  CAPTION_LANGUAGES,
  CAPTION_PLATFORMS,
  type CaptionAiResponse,
  type CaptionLanguage,
  type CaptionPlatform,
} from "@/lib/caption-ai-shared";

/**
 * The Caption AI tool: one topic in, a set of ready-to-post captions out.
 * No tone picker on purpose — the tone is matched to the topic server-side (lib/caption-ai.ts);
 * the only choices are platform and language, both "Auto" by default.
 * Rendered only for accounts the server already let in; the API re-checks entitlement on every generation.
 */
export function CaptionAiTool({ admin, remaining: initialRemaining }: { admin: boolean; remaining: number | null }) {
  const [topic, setTopic] = useState("");
  const [platform, setPlatform] = useState<CaptionPlatform>("auto");
  const [language, setLanguage] = useState<CaptionLanguage>("auto");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CaptionAiResponse | null>(null);
  const [remaining, setRemaining] = useState(initialRemaining);
  const [copied, setCopied] = useState<string | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  async function generate() {
    const t = topic.trim();
    if (t.length < 3 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api<CaptionAiResponse>("/api/caption-ai", { body: { topic: t, platform, language } });
      setResult(res);
      setRemaining(res.remaining);
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 1800);
  }

  const copyBtn = (key: string, text: string, label: string) => (
    <button
      type="button"
      onClick={() => copy(key, text)}
      aria-label={label}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-semibold text-faint transition hover:bg-surface hover:text-snow"
    >
      {copied === key ? <IconCheck className="size-4 text-volt" /> : <IconCopy className="size-4" />}
      {copied === key ? "Copied" : "Copy"}
    </button>
  );

  return (
    <div className="mx-auto w-full max-w-[880px]">
      <div className="hero-prompt">
        <label htmlFor="caption-topic" className="sr-only">
          Your topic
        </label>
        <textarea
          id="caption-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value.slice(0, 300))}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") generate();
          }}
          rows={3}
          placeholder="What's your post about? e.g. my first 100 days of gym, a new cafe in Pune, why I quit my job…"
          className="hero-prompt-input"
          aria-describedby="caption-topic-hint"
        />
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="caption-platform">
            Platform
          </label>
          <select
            id="caption-platform"
            value={platform}
            onChange={(e) => setPlatform(e.target.value as CaptionPlatform)}
            className="h-10 rounded-full border border-edge-2 bg-white px-3.5 text-[13.5px] font-semibold text-snow"
          >
            {CAPTION_PLATFORMS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="caption-language">
            Language
          </label>
          <select
            id="caption-language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as CaptionLanguage)}
            className="h-10 rounded-full border border-edge-2 bg-white px-3.5 text-[13.5px] font-semibold text-snow"
          >
            {CAPTION_LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
          <span id="caption-topic-hint" className="ml-auto hidden text-[12.5px] text-faint sm:block">
            {topic.length}/300 · ⌘↵ to generate
          </span>
          <button type="button" onClick={generate} disabled={busy || topic.trim().length < 3} className="btn btn-primary btn-md ml-auto sm:ml-0">
            {busy ? <Spinner /> : <IconSpark className="size-4" />}
            {busy ? "Writing…" : result ? "Write more" : "Write my captions"}
          </button>
        </div>
      </div>

      <p className="mt-3 text-center text-[13px] text-faint" aria-live="polite">
        {admin
          ? "Admin access — unlimited generations."
          : remaining === null
            ? null
            : `${remaining} generation${remaining === 1 ? "" : "s"} left this month on your plan.`}{" "}
        The tone is matched to your topic automatically — funny topics get funny captions, serious ones stay serious.
      </p>

      {error && (
        <div role="alert" className="card mt-6 flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <p className="text-[14.5px] font-medium text-snow">{error}</p>
          <button type="button" onClick={generate} disabled={busy} className="btn btn-white btn-sm">
            Try again
          </button>
        </div>
      )}

      {busy && !result && (
        <div className="mt-8 grid gap-3 sm:grid-cols-2" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="card animate-pulse px-5 py-5">
              <div className="h-3 w-16 rounded-full bg-night-4" />
              <div className="mt-3 h-3.5 w-full rounded-full bg-night-4" />
              <div className="mt-2 h-3.5 w-2/3 rounded-full bg-night-4" />
            </div>
          ))}
        </div>
      )}

      {result && (
        <div ref={resultsRef} className="mt-10 scroll-mt-28" aria-live="polite">
          <p className="eyebrow text-center text-volt">Matched to your topic</p>
          <h2 className="mt-2 text-center font-display text-[26px] font-bold tracking-[-0.02em] text-snow sm:text-[32px]">{result.matchedTo}</h2>

          <h3 className="mt-10 text-[15px] font-bold text-snow">Captions — tap copy, post as-is</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {result.captions.map((c, i) => (
              <article key={i} className="card card-hover flex flex-col px-5 py-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-volt-soft px-2.5 py-1 text-[11.5px] font-bold uppercase tracking-[0.06em] text-volt-deep">{c.angle}</span>
                  {copyBtn(`caption-${i}`, c.text, `Copy caption ${i + 1}`)}
                </div>
                <p className="mt-2.5 whitespace-pre-line text-[15px] leading-relaxed text-fog">{c.text}</p>
              </article>
            ))}
          </div>

          <div className="mt-8 grid gap-3 md:grid-cols-2">
            <section className="card px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[15px] font-bold text-snow">Title &amp; topic ideas</h3>
                {copyBtn("titles", result.titles.join("\n"), "Copy all title ideas")}
              </div>
              <ul className="mt-2 divide-y divide-edge">
                {result.titles.map((t, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 py-2">
                    <span className="text-[14.5px] leading-snug text-fog">{t}</span>
                    {copyBtn(`title-${i}`, t, `Copy title idea ${i + 1}`)}
                  </li>
                ))}
              </ul>
            </section>
            <section className="card px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[15px] font-bold text-snow">Hashtags</h3>
                {copyBtn("hashtags", result.hashtags.join(" "), "Copy all hashtags")}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {result.hashtags.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => copy(`tag-${h}`, h)}
                    className={cx(
                      "rounded-full border px-3 py-1.5 text-[13px] font-semibold transition",
                      copied === `tag-${h}` ? "border-volt bg-volt text-white" : "border-edge-2 bg-white text-fog hover:border-snow hover:text-snow",
                    )}
                    aria-label={`Copy ${h}`}
                  >
                    {h}
                  </button>
                ))}
              </div>
              <p className="mt-4 text-[13px] leading-relaxed text-faint">Want a different set? Change the topic a little, or hit “Write more” for fresh angles on the same topic.</p>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
