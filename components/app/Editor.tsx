"use client";
import { enterToSubmit } from "@/lib/keys";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Aspect, EditOptions } from "@/engine/types";
import { api, ApiError, type Me } from "@/lib/client-api";
import { isPaywallError, openPaywall, type PaywallReason } from "./Paywall";
import type { ProjectDetail } from "@/lib/projects";
import { IconArrowUp, IconDownload, IconPlug, IconSpark } from "../icons";
import { Button, Progress, Spinner, cx } from "../ui";
import { Seg } from "../ui-client";

type Detail = ProjectDetail;
type Version = Detail["versions"][number];
type Timeline = Version["timeline"];

const FIXES: Array<{ fix: string; label: string; when?: (o: EditOptions | null) => boolean }> = [
  { fix: "shorter", label: "Shorter" },
  { fix: "longer", label: "Longer" },
  { fix: "more_animation", label: "More motion" },
  { fix: "less_animation", label: "Calmer" },
  { fix: "new_music", label: "New music" },
  { fix: "captions_off", label: "Captions off", when: (o) => o?.captions?.enabled !== false },
  { fix: "captions_on", label: "Captions on", when: (o) => o?.captions?.enabled === false },
  { fix: "regenerate", label: "New take" },
];
const SUGGESTIONS = ["Add a hook at the start", "Show the numbers I mention", "Make it 20 seconds", "Start with the best shot", "Switch to square", "Remove the motion graphics"];

const STAGES = [
  { key: "ingest", label: "Reading your clips" },
  { key: "analyze", label: "Watching every moment" },
  { key: "plan", label: "Planning the edit" },
  { key: "render", label: "Rendering" },
];
const KIND: Record<string, string> = { generate: "First edit", variation: "Variation", prompt: "Chat edit", fix: "Quick fix" };
const CLIP_COLORS = ["#4b5a2a", "#2f4d5c", "#5c3d2e", "#4a3a5e", "#2e5c48", "#5c5230", "#5c2e45", "#30455c"];
const GFX_LABEL: Record<string, string> = { hook: "Hook", callout: "Callout", number: "Number", list: "List", emphasis: "Impact", cta: "End card", progress: "Progress" };

export function Editor({ initial }: { initial: Detail }) {
  const router = useRouter();
  const [d, setD] = useState<Detail>(initial);
  const [me, setMe] = useState<Me | null>(null);
  const [selected, setSelected] = useState<string | null>(initial.currentVersionId ?? initial.versions[0]?.id ?? null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ message: string; upgrade?: boolean } | null>(null);
  const [time, setTime] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const lastCurrent = useRef(initial.currentVersionId);

  const active = Boolean(d.job && (d.job.status === "queued" || d.job.status === "running"));

  const refresh = useCallback(async () => {
    try {
      const next = await api<Detail>(`/api/projects/${d.id}`);
      setD(next);
      if (next.currentVersionId && next.currentVersionId !== lastCurrent.current) {
        lastCurrent.current = next.currentVersionId;
        setSelected(next.currentVersionId);
        api<Me>("/api/me").then(setMe).catch(() => undefined);
        router.refresh();
      }
    } catch {
      /* keep polling */
    }
  }, [d.id, router]);

  useEffect(() => {
    api<Me>("/api/me").then(setMe).catch(() => undefined);
  }, []);
  useEffect(() => {
    const t = setInterval(refresh, active ? 1500 : 10000);
    return () => clearInterval(t);
  }, [refresh, active]);
  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: "smooth" });
  }, [d.messages.length, active]);

  const version = d.versions.find((v) => v.id === selected) ?? d.versions[0] ?? null;
  const vOptions = (version?.options ?? d.options) as EditOptions | null;
  const plan = me?.plan;
  const freeLeft = plan ? Math.max(0, plan.revisionsPerVideo - d.revisionsUsed) : null;
  const disabled = active || sending || !version;

  const revise = async (body: Record<string, unknown>) => {
    setError(null);
    setSending(true);
    try {
      await api(`/api/projects/${d.id}/revise`, { body: { ...body, versionId: version?.id } });
      await refresh();
      return true;
    } catch (e) {
      setError({ message: e instanceof Error ? e.message : "Couldn't send that.", upgrade: e instanceof ApiError && e.code === "quota" });
      if (isPaywallError(e)) openPaywall({ reason: e.code as PaywallReason, message: e.message });
      return false;
    } finally {
      setSending(false);
    }
  };

  const retry = async () => {
    if (!d.options) return;
    const o = d.options as EditOptions;
    setError(null);
    setSending(true);
    try {
      await api(`/api/projects/${d.id}/generate`, {
        // Same settings as the failed attempt, including enhance mode (keep the user's cut).
        body: { prompt: o.note, vibe: o.autoVibe ? "auto" : o.vibe, length: o.autoLength ? "auto" : o.length, animation: o.animation, captions: o.captions, music: o.music, aspect: o.aspect, graphics: o.graphics, sfx: o.sfx, variations: 1, mode: o.keepCut ? "enhance" : "edit" },
      });
      await refresh();
    } catch (e) {
      setError({ message: e instanceof Error ? e.message : "Couldn't start.", upgrade: e instanceof ApiError && e.code === "quota" });
      if (isPaywallError(e)) openPaywall({ reason: e.code as PaywallReason, message: e.message });
    } finally {
      setSending(false);
    }
  };

  const aspect = (vOptions?.aspect ?? "9:16") as Aspect;
  const frame = aspect === "16:9" ? "aspect-video w-full max-w-[880px]" : aspect === "1:1" ? "aspect-square h-full max-h-[62vh]" : "aspect-[9/16] h-full max-h-[64vh]";

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      {/* Top bar */}
      <div className="flex flex-wrap items-center gap-3 border-b border-edge px-4 py-3 sm:px-6">
        <Link href="/app/projects" className="text-sm text-fog hover:text-snow">
          Projects
        </Link>
        <span className="text-edge-2">/</span>
        <h1 className="min-w-0 max-w-[40vw] truncate text-sm font-medium">{d.title}</h1>
        {active ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-volt/15 px-2.5 py-0.5 text-xs text-volt">
            <span className="size-1.5 animate-blink rounded-full bg-volt" /> Editing
          </span>
        ) : version ? (
          <span className="rounded-full bg-white/8 px-2.5 py-0.5 text-xs text-snow/70">v{version.number}</span>
        ) : null}
        {version && (
          <div className="ml-auto flex items-center gap-2">
            <Seg<Aspect> value={aspect} onChange={(a) => a !== aspect && !disabled && revise({ aspect: a })} options={[{ value: "9:16", label: "9:16" }, { value: "1:1", label: "1:1" }, { value: "16:9", label: "16:9" }]} />
            {plan?.watermark && (
              <button type="button" onClick={() => openPaywall({ reason: "watermark" })} className="hidden h-8 items-center rounded-full border border-volt/50 px-3 text-xs font-semibold text-volt transition hover:bg-volt/10 sm:inline-flex">
                Remove watermark
              </button>
            )}
            <a href={version.downloadUrl} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-snow px-3.5 text-xs font-semibold text-ink transition hover:bg-white">
              <IconDownload className="size-3.5" /> Download
            </a>
          </div>
        )}
      </div>

      <div className="grid min-h-0 flex-1 gap-0 lg:grid-cols-[minmax(0,1fr)_400px]">
        {/* Stage + timeline */}
        <div className="flex min-h-0 min-w-0 flex-col">
          <div className="relative flex min-h-[440px] flex-1 items-center justify-center overflow-hidden bg-[radial-gradient(60%_60%_at_50%_45%,#16180f,#0a0b09)] p-4 sm:p-8">
            {version ? (
              <div className={cx("relative overflow-hidden rounded-2xl bg-black shadow-[0_30px_80px_-20px_rgb(0_0_0/0.9)] ring-1 ring-white/5", frame)}>
                <video
                  ref={videoRef}
                  key={version.id}
                  src={version.videoUrl}
                  poster={version.thumbUrl ?? undefined}
                  controls
                  playsInline
                  autoPlay
                  muted
                  onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
                  className="size-full object-contain"
                />
                {active && (
                  <div className="absolute inset-x-3 top-3 flex items-center gap-2 rounded-xl bg-black/70 px-3 py-2 text-xs text-white backdrop-blur">
                    <Spinner className="size-3" /> Making your change…
                  </div>
                )}
              </div>
            ) : active && d.job ? (
              <FirstEdit job={d.job} />
            ) : d.status === "draft" ? (
              <div className="max-w-sm text-center">
                <p className="text-2xl font-semibold tracking-tight">This upload didn&apos;t finish</p>
                <p className="mt-2 text-sm text-fog">Start a new video and add your clips again.</p>
                <Link href="/app" className="mt-6 inline-flex rounded-full bg-volt px-5 py-2.5 text-sm font-semibold text-ink">
                  New video
                </Link>
              </div>
            ) : (
              <div className="max-w-md text-center">
                <p className="text-2xl font-semibold tracking-tight">The edit didn&apos;t work</p>
                <p className="mt-2 whitespace-pre-line text-sm text-fog">{d.error ?? "Something went wrong."} You weren&apos;t charged.</p>
                <Button className="mt-6" onClick={retry} disabled={sending || !d.options}>
                  {sending && <Spinner />} Try again
                </Button>
              </div>
            )}
          </div>

          {version && (
            <div className="border-t border-edge bg-night-2 px-4 py-3 sm:px-6">
              <TimelineView
                tl={version.timeline}
                time={time}
                onSeek={(t) => {
                  if (videoRef.current) videoRef.current.currentTime = t;
                }}
              />
              {d.versions.length > 0 && (
                <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
                  {d.versions.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelected(v.id)}
                      className={cx("flex shrink-0 items-center gap-2 rounded-xl border p-1.5 pr-3 text-left transition", v.id === version.id ? "border-volt/60 bg-volt/10" : "border-edge hover:border-edge-2")}
                    >
                      {v.thumbUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={v.thumbUrl} alt="" className="h-10 w-7 rounded-md object-cover" />
                      )}
                      <span>
                        <span className="block text-xs font-medium">v{v.number}</span>
                        <span className="block max-w-[140px] truncate text-[11px] text-fog" title={v.instruction ?? undefined}>
                          {v.instruction ?? KIND[v.kind] ?? v.kind}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Chat */}
        <aside className="flex min-h-[560px] flex-col border-t border-edge bg-night-2 lg:min-h-0 lg:border-l lg:border-t-0">
          <div className="flex items-center gap-2 border-b border-edge px-4 py-3">
            <span className="flex size-7 items-center justify-center rounded-lg bg-volt text-sm font-black text-ink">V</span>
            <div>
              <p className="text-sm font-medium">Volt AI</p>
              <p className="text-[11px] text-fog">{freeLeft !== null && version ? (freeLeft > 0 ? `${freeLeft} free change${freeLeft === 1 ? "" : "s"} left on this video` : "Changes now use 1 video each") : "Built-in editor"}</p>
            </div>
            <Link href="/app/connections" className="ml-auto inline-flex items-center gap-1 rounded-full border border-edge px-2.5 py-1 text-[11px] text-fog hover:text-snow" title="Use Claude, Cursor or ChatGPT">
              <IconPlug className="size-3" /> Use your AI
            </Link>
          </div>

          <div ref={chatRef} className="scroll-thin flex-1 space-y-3 overflow-y-auto p-4">
            {d.messages.map((m) => (
              <div key={m.id} className={m.role === "user" ? "ml-10 flex justify-end" : "mr-8"}>
                <div className={cx("whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed", m.role === "user" ? "rounded-br-md bg-snow text-ink" : "rounded-bl-md border border-edge bg-night-3 text-snow/90")}>
                  {m.text}
                  {m.role === "assistant" && m.versionId && m.versionId !== version?.id && d.versions.some((v) => v.id === m.versionId) && (
                    <button className="mt-1.5 block text-xs font-medium text-volt underline" onClick={() => setSelected(m.versionId)}>
                      Show this version
                    </button>
                  )}
                </div>
              </div>
            ))}
            {active && d.job && (
              <div className="mr-8 rounded-2xl border border-volt/25 bg-volt/[0.06] p-3.5">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 text-snow">
                    <Spinner className="size-3 text-volt" />
                    {d.job.status === "queued" ? "Waiting for a free editor…" : (d.job.message ?? "Working")}
                  </span>
                  <span className="font-mono text-fog">{Math.round((d.job.progress ?? 0) * 100)}%</span>
                </div>
                <Progress dark value={d.job.progress ?? 0} />
              </div>
            )}
            {version && !active && d.messages.length <= 3 && (
              <div className="pt-2">
                <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-fog">Try asking</p>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} type="button" onClick={() => setInput(s)} className="rounded-full border border-edge px-2.5 py-1 text-xs text-snow/75 hover:border-edge-2 hover:text-snow">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2.5 border-t border-edge p-3">
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
              {FIXES.filter((f) => !f.when || f.when(vOptions)).map((f) => (
                <button
                  key={f.fix}
                  type="button"
                  disabled={disabled}
                  onClick={() => revise({ fix: f.fix })}
                  className="shrink-0 rounded-full border border-edge bg-night-3 px-2.5 py-1 text-xs text-snow/75 transition hover:border-edge-2 hover:text-snow disabled:opacity-35"
                >
                  {f.label}
                </button>
              ))}
            </div>
            {error && (
              <p className="rounded-xl bg-danger/15 px-3 py-2 text-xs text-[#ff8a8e]">
                {error.message}{" "}
                {error.upgrade && (
                  <Link href="/app/billing" className="font-semibold text-volt underline">
                    Upgrade
                  </Link>
                )}
              </p>
            )}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const text = input.trim();
                if (text && (await revise({ instruction: text }))) setInput("");
              }}
              className="flex items-end gap-2 rounded-2xl border border-edge-2 bg-night-3 p-1.5 focus-within:border-volt/50"
            >
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  const form = e.currentTarget.form;
                  enterToSubmit(() => form?.requestSubmit())(e);
                }}
                rows={1}
                maxLength={500}
                disabled={!version}
                placeholder={version ? "Tell Volt what to change…" : "Your first edit is on its way…"}
                className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-2.5 py-2 text-sm text-snow outline-none placeholder:text-fog/80"
              />
              <button type="submit" disabled={disabled || !input.trim()} className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-volt text-ink transition hover:bg-volt-bright disabled:bg-night-4 disabled:text-fog" aria-label="Send">
                {sending ? <Spinner className="size-3.5" /> : <IconArrowUp className="size-4" />}
              </button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}

function TimelineView({ tl, time, onSeek }: { tl: Timeline; time: number; onSeek: (t: number) => void }) {
  const D = tl.duration || 1;
  const clips = [...new Set(tl.shots.map((s) => s.clip))];
  let acc = 0;
  const shots = tl.shots.map((s) => {
    const start = acc;
    acc += s.d;
    return { ...s, start };
  });
  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onSeek(Math.max(0, Math.min(D, ((e.clientX - r.left) / r.width) * D)));
  };
  const ticks = Array.from({ length: Math.floor(D) + 1 }, (_, i) => i);
  return (
    <div className="select-none">
      <div className="mb-1.5 flex items-center justify-between text-[11px] text-fog">
        <span className="font-mono">
          {time.toFixed(1)}s / {D.toFixed(1)}s
        </span>
        <span>
          {tl.shots.length} shots · {tl.graphics.length} graphics{tl.music ? " · music" : ""}
        </span>
      </div>
      <div className="relative cursor-pointer" onClick={seek}>
        <div className="relative h-4">
          {ticks.map((t) => (
            <span key={t} className="absolute top-0 h-full border-l border-edge-2/70" style={{ left: `${(t / D) * 100}%` }}>
              {t % 5 === 0 && <span className="absolute left-1 top-0 font-mono text-[9px] leading-none text-fog">{t}s</span>}
            </span>
          ))}
        </div>
        <div className="relative h-10 overflow-hidden rounded-lg bg-night-3">
          {shots.map((s, i) => (
            <div
              key={i}
              className="absolute inset-y-0 border-r border-night-2"
              style={{ left: `${(s.start / D) * 100}%`, width: `${(s.d / D) * 100}%`, background: CLIP_COLORS[clips.indexOf(s.clip) % CLIP_COLORS.length] }}
              title={`Shot ${i + 1} · ${s.d.toFixed(1)}s${s.effect !== "none" ? ` · ${s.effect.replace("_", " ")}` : ""}${s.transition !== "cut" ? ` · ${s.transition}` : ""}`}
            >
              {s.transition !== "cut" && <span className="absolute inset-y-0 left-0 w-[3px] bg-volt" />}
              {s.effect !== "none" && <span className="absolute bottom-1 right-1 size-1.5 rounded-full bg-white/60" />}
              {s.speech && <span className="absolute left-1.5 top-1 text-[9px] font-medium uppercase tracking-wide text-white/80">voice</span>}
            </div>
          ))}
        </div>
        <div className="relative mt-1 h-6">
          {tl.graphics
            .filter((g) => g.type !== "progress")
            .map((g, i) => (
              <div
                key={i}
                className="absolute inset-y-0 flex items-center gap-1 overflow-hidden rounded-md border border-volt/40 bg-volt/15 px-1.5 text-[10px] text-volt"
                style={{ left: `${(g.start / D) * 100}%`, width: `${Math.max(2, ((g.end - g.start) / D) * 100)}%` }}
                title={`${GFX_LABEL[g.type] ?? g.type}: ${g.text}`}
              >
                <IconSpark className="size-2.5 shrink-0" />
                <span className="truncate">{GFX_LABEL[g.type] ?? g.type}</span>
              </div>
            ))}
        </div>
        {tl.music && <div className="mt-1 h-4 rounded-md bg-[repeating-linear-gradient(90deg,rgb(143_146_135/0.35)_0_2px,transparent_2px_5px)] [mask-image:linear-gradient(transparent,black_30%,black_70%,transparent)]" title={`Music: ${tl.music}`} />}
        <div className="pointer-events-none absolute -top-0.5 bottom-0 w-px bg-snow" style={{ left: `${Math.min(100, (time / D) * 100)}%` }}>
          <span className="absolute -left-1 -top-0.5 size-2 rounded-full bg-snow" />
        </div>
      </div>
    </div>
  );
}

function FirstEdit({ job }: { job: NonNullable<Detail["job"]> }) {
  const stage = job.stage === "transcribe" ? "analyze" : (job.stage ?? "ingest");
  const current = Math.max(0, STAGES.findIndex((s) => s.key === stage));
  return (
    <div className="w-full max-w-sm">
      <div className="relative mx-auto mb-8 aspect-[9/16] w-40 overflow-hidden rounded-2xl border border-edge bg-night-3">
        <div className="absolute inset-0 animate-pulse bg-[linear-gradient(110deg,transparent_30%,rgb(190_206_22/0.10)_50%,transparent_70%)]" />
        <div className="absolute inset-x-3 bottom-3 space-y-1.5">
          <div className="h-2 w-3/4 rounded bg-white/10" />
          <div className="h-2 w-1/2 rounded bg-white/10" />
        </div>
      </div>
      <p className="text-center text-2xl font-semibold tracking-tight">{job.status === "queued" ? "Waiting for a free editor" : "Editing your video"}</p>
      <p className="mt-1 text-center text-sm text-fog">{job.message ?? ""}</p>
      <Progress dark value={job.progress ?? 0} className="mt-5" />
      <ol className="mt-6 space-y-2.5 text-sm">
        {STAGES.map((s, i) => (
          <li key={s.key} className={cx("flex items-center gap-3", i < current ? "text-snow/70" : i === current ? "text-snow" : "text-fog")}>
            <span className={cx("flex size-5 items-center justify-center rounded-full text-[10px]", i < current ? "bg-volt text-ink" : i === current ? "border border-volt text-volt" : "border border-edge-2")}>{i < current ? "✓" : i + 1}</span>
            {s.label}
            {i === current && <Spinner className="ml-auto size-3 text-volt" />}
          </li>
        ))}
      </ol>
      <p className="mt-6 text-center text-xs text-fog">Usually 1–3 minutes. You can leave — it keeps editing.</p>
    </div>
  );
}
