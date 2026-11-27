"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import { VIBE_PRESETS } from "@/engine/presets";
import { CAPTION_STYLE_IDS, VIBES, type AnimationLevel, type CaptionStyleId, type GraphicsLevel, type MusicMode, type Vibe } from "@/engine/types";
import { api, ApiError, uploadFile } from "@/lib/client-api";
import { isPaywallError, openPaywall, type PaywallReason } from "./Paywall";
import { enterToSubmit } from "@/lib/keys";
import { formatById, type Format } from "@/lib/formats";
import { StyleCards } from "../StyleCards";
import { MicButton } from "../MicButton";
import { IconArrowUp, IconFilm, IconLink, IconSliders, IconUpload, IconX } from "../icons";
import { Progress, Spinner, cx } from "../ui";
import { Menu, Popover, Seg, Toggle } from "../ui-client";

interface Clip {
  key: string;
  file: File;
  url: string;
  duration: number | null;
}

export interface ComposerPlan {
  name: string;
  maxVariations: number;
  maxFootageMinutes: number;
  maxClips: number;
  remaining: number;
}

export interface ComposerHandle {
  apply: (p: { style?: Vibe | "auto"; prompt?: string }) => void;
  /** Home-page quick actions: the same controls as the composer's own buttons. */
  openFiles: () => void;
  openLink: () => void;
  pickFormat: (id: string) => void;
}

const fmtDur = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const isVideo = (f: File) => f.type.startsWith("video/") || /\.(mp4|mov|m4v|webm|mkv|3gp|avi)$/i.test(f.name);

function readDuration(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.muted = true;
    v.onloadedmetadata = () => resolve(Number.isFinite(v.duration) ? v.duration : null);
    v.onerror = () => resolve(null);
    v.src = url;
  });
}

type Length = "auto" | "15" | "30" | "45" | "60" | "90";
type Aspect = "auto" | "9:16" | "1:1" | "16:9";

/** The composer: clips + links + prompt + style/format/length + advanced options -> a new edit. */
export const Composer = forwardRef<
  ComposerHandle,
  { plan: ComposerPlan; initialPrompt?: string; initialStyle?: Vibe | "auto"; initialLink?: string; initialCaption?: CaptionStyleId; initialMode?: "edit" | "enhance"; initialFormat?: string; onModeChange?: (mode: "edit" | "enhance") => void }
>(function Composer(
  { plan, initialPrompt = "", initialStyle = "auto", initialLink, initialCaption, initialMode = "edit", initialFormat, onModeChange },
  ref,
) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [clips, setClips] = useState<Clip[]>([]);
  const [links, setLinks] = useState<string[]>(initialLink ? [initialLink] : []);
  const [linkDraft, setLinkDraft] = useState("");
  const [showLink, setShowLink] = useState(Boolean(initialLink));
  const [rights, setRights] = useState(false);
  const [dragging, setDragging] = useState(false);

  const [prompt, setPrompt] = useState(initialPrompt);
  const [style, setStyle] = useState<Vibe | "auto">(initialStyle);
  const [aspect, setAspect] = useState<Aspect>("auto");
  const [length, setLength] = useState<Length>("auto");
  const [animation, setAnimation] = useState<AnimationLevel>("medium");
  const [graphics, setGraphics] = useState<GraphicsLevel>("subtle");
  const [captionsOn, setCaptionsOn] = useState(true);
  const [captionStyle, setCaptionStyle] = useState<CaptionStyleId | "auto">(initialCaption ?? "auto");
  const [mode, setMode] = useState<"edit" | "enhance">(initialMode);
  const [music, setMusic] = useState<MusicMode>("auto");
  const [sfx, setSfx] = useState(true);
  const [broll, setBroll] = useState(true);
  const [emojis, setEmojis] = useState(true);
  const [zooms, setZooms] = useState(true);
  const [variations, setVariations] = useState(1);

  const [formatId, setFormatId] = useState(initialFormat ?? (initialMode === "enhance" ? "polish" : "auto"));
  const voiceBase = useRef<string | null>(null);

  /** A format sets everything at once; the Options menu can still fine-tune it. */
  const pickFormat = useCallback((f: Format) => {
    setFormatId(f.id);
    setStyle(f.vibe);
    setLength(f.length === "auto" ? "auto" : (String(f.length) as Length));
    setAnimation(f.animation);
    setGraphics(f.graphics);
    setCaptionsOn(true);
    setCaptionStyle(f.captions);
    setMode(f.mode);
  }, []);
  useEffect(() => {
    if (initialFormat) pickFormat(formatById(initialFormat));
  }, [initialFormat, pickFormat]);
  // Lets the page's mode toggle (Ref 02's segmented control) follow whatever the composer is set to.
  useEffect(() => {
    onModeChange?.(mode);
  }, [mode, onModeChange]);

  const [phase, setPhase] = useState<"idle" | "creating" | "uploading" | "starting">("idle");
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [error, setError] = useState<{ message: string; upgrade?: boolean } | null>(null);

  useImperativeHandle(ref, () => ({
    apply: (p) => {
      if (p.style) setStyle(p.style);
      if (p.prompt !== undefined) setPrompt(p.prompt);
      textRef.current?.focus();
    },
    openFiles: () => inputRef.current?.click(),
    // The link box focuses itself when it appears.
    openLink: () => setShowLink(true),
    pickFormat: (id) => {
      pickFormat(formatById(id));
      textRef.current?.focus();
    },
  }));

  useEffect(() => () => clips.forEach((c) => URL.revokeObjectURL(c.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const addFiles = useCallback(async (list: FileList | File[]) => {
    const added = [...list].filter(isVideo).map((file) => ({ key: `${file.name}-${file.size}-${file.lastModified}`, file, url: URL.createObjectURL(file), duration: null as number | null }));
    setClips((prev) => {
      const seen = new Set(prev.map((c) => c.key));
      return [...prev, ...added.filter((c) => !seen.has(c.key))];
    });
    for (const c of added) {
      const d = await readDuration(c.url);
      setClips((prev) => prev.map((p) => (p.key === c.key ? { ...p, duration: d } : p)));
    }
  }, []);

  const addLink = () => {
    const v = linkDraft.trim();
    if (!v) return;
    try {
      const u = new URL(v);
      if (!/^https?:$/.test(u.protocol)) throw new Error();
    } catch {
      setError({ message: "That doesn't look like a link. Paste a full https:// link." });
      return;
    }
    setError(null);
    setLinks((l) => (l.includes(v) ? l : [...l, v]));
    setLinkDraft("");
  };

  const total = clips.reduce((s, c) => s + (c.duration ?? 0), 0);
  const tooMuch = total > plan.maxFootageMinutes * 60;
  const tooMany = clips.length + links.length > plan.maxClips;
  const busy = phase !== "idle";
  const hasMedia = clips.length + links.length > 0;
  const outOfVideos = plan.remaining < variations;
  const canSubmit = hasMedia && !busy && !tooMuch && !tooMany && !outOfVideos && (links.length === 0 || rights);
  const overall = useMemo(() => {
    const sum = clips.reduce((s, c) => s + c.file.size, 0) || 1;
    return clips.reduce((s, c) => s + c.file.size * (progress[c.key] ?? 0), 0) / sum;
  }, [clips, progress]);

  const submit = async () => {
    if (!canSubmit) return;
    setError(null);
    try {
      setPhase("creating");
      const fmt = formatById(formatId);
      const title = (prompt.trim() || (fmt.id !== "auto" ? fmt.label : "")).slice(0, 60);
      const { id } = await api<{ id: string }>("/api/projects", { body: { title: title || undefined } });
      if (clips.length) {
        const { uploads } = await api<{ uploads: Array<{ assetId: string; uploadUrl: string; contentType: string }> }>(`/api/projects/${id}/uploads`, {
          body: { files: clips.map((c) => ({ name: c.file.name, size: c.file.size, type: c.file.type || "video/mp4" })) },
        });
        setPhase("uploading");
        let next = 0;
        const worker = async () => {
          while (next < uploads.length) {
            const i = next++;
            const clip = clips[i]!;
            await uploadFile(uploads[i]!.uploadUrl, clip.file, uploads[i]!.contentType, (f) => setProgress((p) => ({ ...p, [clip.key]: f })));
            setProgress((p) => ({ ...p, [clip.key]: 1 }));
          }
        };
        await Promise.all(Array.from({ length: Math.min(3, uploads.length) }, worker));
        await api(`/api/projects/${id}/uploads/complete`, { body: { assetIds: uploads.map((u) => u.assetId) } });
      }
      if (links.length) await api(`/api/projects/${id}/links`, { body: { urls: links, rightsConfirmed: rights } });
      setPhase("starting");
      await api(`/api/projects/${id}/generate`, {
        body: {
          // What the user said, and the format's brief as separate guidance (never shown as their words or on screen).
          prompt: prompt.trim().slice(0, 1000) || undefined,
          brief: fmt.brief || undefined,
          format: fmt.id === "auto" ? undefined : fmt.label,
          design: fmt.design ?? "none",
          vibe: style,
          length: length === "auto" ? "auto" : Number(length),
          aspect,
          animation,
          graphics,
          music,
          sfx,
          broll,
          emojis,
          zooms,
          variations,
          mode,
          captions: captionStyle === "auto" && captionsOn ? undefined : { enabled: captionsOn, style: captionStyle === "auto" ? "bold" : captionStyle },
        },
      });
      router.push(`/app/p/${id}`);
      router.refresh();
    } catch (e) {
      setPhase("idle");
      setError({ message: e instanceof Error ? e.message : "Something went wrong.", upgrade: e instanceof ApiError && ["quota", "plan", "limit", "app_editor"].includes(e.code ?? "") });
      if (isPaywallError(e)) openPaywall({ reason: e.code as PaywallReason, message: e.message });
    }
  };

  return (
    <div className="w-full">
      <div
        className={cx(
          // Ref 02: the composer sits in a gradient hairline; dropping files turns it solid blue.
          "relative rounded-[16px] p-2 shadow-[0_30px_80px_-40px_rgb(12_12_12/0.18)] transition",
          dragging ? "border-[1.2px] border-snow bg-night-2 ring-4 ring-black/[0.06]" : "hairline",
        )}
        onDragOver={(e) => {
          e.preventDefault();
          if (!busy) setDragging(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!busy) void addFiles(e.dataTransfer.files);
        }}
      >
        {dragging && (
          <div className="pointer-events-none absolute inset-2 z-10 flex flex-col items-center justify-center rounded-[12px] border-2 border-dashed border-snow/40 bg-white/90 text-snow">
            <IconUpload className="size-8" />
            <p className="mt-2 text-sm font-medium">Drop your clips</p>
          </div>
        )}
        <input ref={inputRef} type="file" accept="video/*,.mov,.mkv" multiple hidden onChange={(e) => e.target.files && addFiles(e.target.files)} />

        {(clips.length > 0 || links.length > 0) && (
          <div className="no-scrollbar flex gap-2 overflow-x-auto px-2 pb-1 pt-2">
            {clips.map((c) => (
              <div key={c.key} className="group relative w-[58px] shrink-0">
                <div className="relative aspect-[9/16] overflow-hidden rounded-lg bg-night-4">
                  <video src={`${c.url}#t=0.5`} muted playsInline preload="metadata" className="size-full object-cover" />
                  {c.duration !== null && <span className="absolute bottom-0.5 right-0.5 rounded bg-white/90 px-1 font-mono text-[9px] text-ink">{fmtDur(c.duration)}</span>}
                  {phase === "uploading" && (
                    <div className="absolute inset-x-1 bottom-1">
                      <Progress dark value={progress[c.key] ?? 0} className="h-1" />
                    </div>
                  )}
                </div>
                {!busy && (
                  <button
                    type="button"
                    aria-label={`Remove ${c.file.name}`}
                    onClick={() => {
                      URL.revokeObjectURL(c.url);
                      setClips((p) => p.filter((x) => x.key !== c.key));
                    }}
                    className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-deep text-white opacity-0 shadow transition group-hover:opacity-100 focus:opacity-100"
                  >
                    <IconX className="size-3" />
                  </button>
                )}
              </div>
            ))}
            {links.map((l) => (
              <div key={l} className="group relative flex h-[103px] w-[150px] shrink-0 flex-col justify-between rounded-lg border border-edge bg-night-3 p-2.5">
                <IconLink className="size-4 text-snow" />
                <p className="line-clamp-3 break-all text-[11px] leading-snug text-snow/70">{l.replace(/^https?:\/\//, "")}</p>
                {!busy && (
                  <button type="button" aria-label="Remove link" onClick={() => setLinks((p) => p.filter((x) => x !== l))} className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-deep text-white opacity-0 shadow group-hover:opacity-100 focus:opacity-100">
                    <IconX className="size-3" />
                  </button>
                )}
              </div>
            ))}
            {!busy && (
              <button type="button" onClick={() => inputRef.current?.click()} className="flex h-[103px] w-[58px] shrink-0 items-center justify-center rounded-lg border border-dashed border-edge-2 text-fog hover:border-fog hover:text-snow" aria-label="Add more clips">
                +
              </button>
            )}
          </div>
        )}

        {showLink && (
          <div className="mx-2 mt-2 flex items-center gap-2 rounded-xl border border-edge bg-night-3 pl-3 pr-1.5">
            <IconLink className="size-4 shrink-0 text-fog" />
            <input
              autoFocus
              value={linkDraft}
              onChange={(e) => setLinkDraft(e.target.value)}
              onKeyDown={enterToSubmit(addLink)}
              placeholder="Paste a Google Drive, Dropbox or direct video link"
              aria-label="Video link"
              className="h-11 min-w-0 flex-1 bg-transparent text-[16px] text-snow outline-none placeholder:text-faint sm:text-sm"
            />
            <button type="button" onClick={addLink} className="h-7 rounded-lg bg-deep px-3 text-xs font-semibold text-white">
              Add
            </button>
          </div>
        )}

        {!hasMedia && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="mx-2 mt-2 flex w-[calc(100%-1rem)] flex-col items-center justify-center rounded-[20px] border-2 border-dashed border-edge-2 bg-night-3/60 px-4 py-7 text-center transition hover:border-snow/30 hover:bg-surface"
          >
            <span className="flex size-11 items-center justify-center rounded-2xl bg-volt text-white btn-glow">
              <IconUpload className="size-5" />
            </span>
            <span className="mt-3 text-[15px] font-semibold text-snow">Drop your raw clips here</span>
            <span className="mt-0.5 text-[13px] text-fog">or click to choose files · paste a link with the 🔗 button</span>
          </button>
        )}

        <div className="px-2 pt-3">
          <p className="mb-1.5 px-1 text-[12px] font-semibold text-fog">
            Pick a style <span className="font-normal text-faint">— or leave it and the AI decides. Every card is a real KivoEdit edit.</span>
          </p>
          <StyleCards value={formatId} onChange={pickFormat} bleed={false} small />
          {mode === "enhance" && <p className="mt-1 px-1 text-[12px] text-fog">Your cut and audio stay exactly as they are; KivoEdit adds captions, punch-in zooms and motion graphics.</p>}
        </div>

        <textarea
          ref={textRef}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={enterToSubmit(() => void submit(), { modifier: true })}
          rows={2}
          maxLength={1000}
          placeholder="How do you want to edit your video? Optional — e.g. “start with the deadlift”. Or tap the mic and say it."
          aria-label="Anything specific (optional)"
          // Three lines on phones, where the hint wraps to three; two from sm up.
          className="block min-h-[92px] w-full resize-none bg-transparent px-3.5 pb-2 pt-3 text-[16px] text-snow outline-none placeholder:text-faint sm:min-h-0 sm:text-[15px]"
        />

        <div className="flex flex-wrap items-center gap-1.5 px-1.5 pb-1">
          <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} className="flex size-8 items-center justify-center rounded-full border border-edge bg-night-3 text-snow/80 hover:border-edge-2 hover:text-snow" aria-label="Upload clips" title="Upload clips">
            <IconUpload className="size-4" />
          </button>
          <button type="button" onClick={() => setShowLink(!showLink)} disabled={busy} className={cx("flex size-8 items-center justify-center rounded-full border transition", showLink ? "border-snow bg-snow text-white" : "border-edge bg-night-3 text-snow/80 hover:text-snow")} aria-label="Paste a link" title="Paste a link">
            <IconLink className="size-4" />
          </button>
          <MicButton
            size="sm"
            onText={(t, final) => {
              if (voiceBase.current === null) voiceBase.current = prompt.trim();
              setPrompt([voiceBase.current, t].filter(Boolean).join(" "));
              if (final) voiceBase.current = null;
            }}
          />
          <span className="mx-0.5 h-5 w-px bg-edge" />
          <Menu
            value={aspect}
            onChange={setAspect}
            label={(v) => (v === "auto" ? "Auto format" : v)}
            options={[
              { value: "auto", label: "Auto", hint: "Vertical unless you say otherwise" },
              { value: "9:16", label: "9:16", hint: "Reels · TikTok · Shorts" },
              { value: "1:1", label: "1:1", hint: "Feed posts" },
              { value: "16:9", label: "16:9", hint: "YouTube" },
            ]}
          />
          <Menu
            value={length}
            onChange={setLength}
            label={(v) => (v === "auto" ? "Auto length" : `${v}s`)}
            options={[{ value: "auto", label: "Auto", hint: "Based on your footage" }, ...(["15", "30", "45", "60", "90"] as const).map((v) => ({ value: v, label: `${v} seconds` }))]}
          />
          <Popover
            className="w-[320px]"
            trigger={(open) => (
              <button type="button" className={cx("inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs transition", open ? "border-snow/40 bg-white text-snow" : "border-edge bg-night-3 text-snow/90 hover:border-edge-2")}>
                <IconSliders className="size-3.5" /> Options
              </button>
            )}
          >
            <div className="space-y-4 text-sm">
              <Row label="Animation">
                <Seg value={animation} onChange={setAnimation} options={[{ value: "minimal", label: "Calm" }, { value: "medium", label: "Medium" }, { value: "max", label: "Max" }]} />
              </Row>
              <Row label="Motion graphics">
                <Seg value={graphics} onChange={setGraphics} options={[{ value: "off", label: "Off" }, { value: "subtle", label: "Subtle" }, { value: "rich", label: "Rich" }]} />
              </Row>
              <Row label="Music">
                <Seg value={music} onChange={setMusic} options={[{ value: "auto", label: "KivoEdit picks" }, { value: "original", label: "Original" }, { value: "none", label: "None" }]} />
              </Row>
              <Row label="Captions">
                <Toggle checked={captionsOn} onChange={setCaptionsOn} label="Captions" />
              </Row>
              {captionsOn && (
                <div className="flex flex-wrap gap-1.5">
                  {(["auto", ...CAPTION_STYLE_IDS] as const).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCaptionStyle(id)}
                      style={id !== "auto" && CAPTION_STYLES[id].family ? { fontFamily: `"${CAPTION_STYLES[id].family}"` } : undefined}
                      className={cx("rounded-full border px-2.5 py-1 text-xs transition", captionStyle === id ? "border-snow bg-snow text-white" : "border-edge-2 text-snow/75 hover:text-snow")}
                    >
                      {id === "auto" ? "Match style" : CAPTION_STYLES[id].label}
                    </button>
                  ))}
                </div>
              )}
              <Row label="Sound effects">
                <Toggle checked={sfx} onChange={setSfx} label="Sound effects" />
              </Row>
              <Row label="B-roll cutaways">
                <Toggle checked={broll} onChange={setBroll} label="B-roll cutaways" />
              </Row>
              <Row label="Emojis on captions">
                <Toggle checked={emojis} onChange={setEmojis} label="Emojis on captions" />
              </Row>
              <Row label="Auto zooms">
                <Toggle checked={zooms} onChange={setZooms} label="Auto zooms" />
              </Row>
              <Row label={`Variations · up to ${plan.maxVariations}`}>
                <div className="flex items-center gap-2">
                  <button type="button" className="size-7 rounded-full border border-edge-2 disabled:opacity-40" disabled={variations <= 1} onClick={() => setVariations(variations - 1)} aria-label="Fewer variations">
                    −
                  </button>
                  <span className="w-5 text-center font-medium">{variations}</span>
                  <button type="button" className="size-7 rounded-full border border-edge-2 disabled:opacity-40" disabled={variations >= plan.maxVariations} onClick={() => setVariations(variations + 1)} aria-label="More variations">
                    +
                  </button>
                </div>
              </Row>
            </div>
          </Popover>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className="btn-primary ml-auto flex h-9 items-center gap-2 rounded-full pl-4 pr-3 text-sm font-semibold text-white transition disabled:bg-night-4 disabled:text-fog disabled:shadow-none"
          >
            {busy ? <Spinner className="size-3.5" /> : null}
            {phase === "creating" ? "Preparing" : phase === "uploading" ? `Uploading ${Math.round(overall * 100)}%` : phase === "starting" ? "Starting" : variations > 1 ? `Create ${variations}` : "Create"}
            {!busy && <IconArrowUp className="size-4" />}
          </button>
        </div>

        {links.length > 0 && (
          <label className="mx-2 mb-1 mt-2 flex items-start gap-2 rounded-xl bg-night-3 px-3 py-2 text-xs text-snow/75">
            <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-0.5 accent-[#0c0c0c]" />I own these videos or have permission to use them.
          </label>
        )}
      </div>

      <div className="mt-2 min-h-5 px-2 text-xs">
        {error ? (
          <p className="text-danger">
            {error.message}{" "}
            {error.upgrade && (
              <button type="button" onClick={() => openPaywall({ reason: "upgrade" })} className="font-semibold text-snow underline">
                See plans
              </button>
            )}
          </p>
        ) : tooMuch ? (
          <p className="text-danger">
            {fmtDur(total)} of footage — the {plan.name} plan allows {plan.maxFootageMinutes} min per video.
          </p>
        ) : tooMany ? (
          <p className="text-danger">The {plan.name} plan allows {plan.maxClips} clips or links per video.</p>
        ) : outOfVideos ? (
          <p className="text-fog">
            You&apos;re out of videos on this plan.{" "}
            <Link href="/app/billing" className="text-snow underline">
              Upgrade
            </Link>
          </p>
        ) : hasMedia ? (
          <p className="text-fog">
            <IconFilm className="mr-1 inline size-3.5" />
            {clips.length > 0 && `${clips.length} clip${clips.length > 1 ? "s" : ""} · ${fmtDur(total)}`}
            {clips.length > 0 && links.length > 0 && " · "}
            {links.length > 0 && `${links.length} link${links.length > 1 ? "s" : ""}`}
            {phase === "uploading" ? " · keep this tab open while uploading" : " · ⌘/Ctrl + Enter to create"}
          </p>
        ) : null}
      </div>
    </div>
  );
});

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-snow/80">{label}</span>
      {children}
    </div>
  );
}
