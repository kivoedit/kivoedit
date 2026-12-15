"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import { CAPTION_LANGUAGES, LANGUAGE_NAMES, type AnimationLevel, type CaptionLanguage, type CaptionStyleId, type GraphicsLevel, type MusicMode, type Vibe } from "@/engine/types";
import { api, ApiError, UploadError, uploadFile } from "@/lib/client-api";
import { fmtBytes, fmtSpeed, keepSamples, speedOf, timeLeft, type Sample } from "@/lib/upload-meter";
import { isPaywallError, openPaywall, type PaywallReason } from "./Paywall";
import { enterToSubmit } from "@/lib/keys";
import { formatById, type Format } from "@/lib/formats";
import { aboutLabel } from "@/lib/job-status";
import { PLANS, TRIAL } from "@/lib/plans";
import { buddyOfFormat } from "@/lib/styles";
import { Kivo } from "../brand/Kivo";
import { MicButton } from "../MicButton";
import { IconArrowUp, IconCheck, IconFilm, IconLink, IconReference, IconSliders, IconUpload, IconWave, IconX } from "../icons";
import { Spinner, cx } from "../ui";
import { Menu, Popover, Seg, Toggle } from "../ui-client";

interface Clip {
  key: string;
  file: File;
  url: string;
  duration: number | null;
  /** A voiceover alone (an audio file): Archive makes the whole video from it. */
  audio: boolean;
}

/** "Edit like this video": a video whose editing style the edit copies (a file to upload, or a link). */
interface Reference {
  file: File | null;
  url: string | null;
  name: string;
  preview: string | null;
  duration: number | null;
}

/** One file's upload: waiting its turn, going up (again, after a dropped connection), up, or given up on. */
interface FileUp {
  state: "waiting" | "uploading" | "retrying" | "done" | "failed";
  /** Bytes sent so far. */
  loaded: number;
}

type UploadSlot = { assetId: string; uploadUrl: string; contentType: string };
type ReferenceBody = { key: string; name: string } | { url: string; name: string };

/**
 * A Create that stopped part-way (an upload that failed, or a refusal such as no videos left). Create again with the
 * same files picks up here: the same project, and files already sent stay sent. Upload links last 3 hours.
 */
interface Attempt {
  sig: string;
  at: number;
  projectId: string;
  uploads: UploadSlot[] | null;
  /** Clips (by key) that finished uploading. */
  sent: Set<string>;
  completed: boolean;
  linksAdded: boolean;
  reference: ReferenceBody | null;
}
const RESUME_MS = 2.5 * 3600_000;
const fileKey = (f: File) => `${f.name}-${f.size}-${f.lastModified}`;

/** Largest reference file (only its first 90 seconds are studied). */
const MAX_REFERENCE_BYTES = 1024 ** 3;

export interface ComposerPlan {
  name: string;
  maxVariations: number;
  maxFootageMinutes: number;
  maxClips: number;
  remaining: number;
  /** Videos the AI director can still make in the plan's window (lib/usage.ts quota). */
  directedLeft: number;
  /** No plan (there's no free one): clips can be added, and making the video starts with the $1 trial or a plan. */
  noPlan: boolean;
}

/** What the composer makes: a new edit from raw clips, captions on the user's own cut, or Shorts from one long video. */
export type ComposerMode = "edit" | "enhance" | "shorts";
/** What the composer is doing, for the mascot on Home: nothing yet, files dragged over it, footage in, a problem to fix, sending. */
export type ComposerStage = "empty" | "drag" | "ready" | "error" | "sending";

export interface ComposerHandle {
  pickFormat: (id: string) => void;
  pickCaption: (id: CaptionStyleId | "auto") => void;
  /** Choose the reference video ("Edit like this video"). */
  openReference: () => void;
}

const fmtDur = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const VIDEO_NAME = /\.(mp4|mov|m4v|webm|mkv|3gp|avi)$/i;
const AUDIO_NAME = /\.(mp3|m4a|wav|aac|ogg|flac)$/i;
/**
 * A voiceover (an audio file the engine reads): in AI edit, Archive makes the whole video from it, with no one on
 * screen. The name decides (a browser may call an .m4a or .ogg a video), as on the server (lib/actions.ts).
 */
const isAudio = (f: File) => AUDIO_NAME.test(f.name);
const isVideo = (f: File) => !isAudio(f) && (f.type.startsWith("video/") || VIDEO_NAME.test(f.name));
const VIDEO_ACCEPT = "video/*,.mov,.mkv";
const AUDIO_ACCEPT = "audio/*,.mp3,.m4a,.wav,.aac,.ogg,.flac";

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

const MODES: Array<{ id: ComposerMode; label: string; short: string; hint: string }> = [
  { id: "edit", label: "AI edit", short: "AI edit", hint: "Raw clips in, a finished video out: cuts, captions, zooms, music and sound." },
  { id: "enhance", label: "Add captions", short: "Captions", hint: "Keep your own cut. KivoEdit adds captions, key words, emojis and zooms." },
  { id: "shorts", label: "Long video → Shorts", short: "Shorts", hint: "One podcast, interview or vlog in (an upload or a Drive, Dropbox or direct link); several captioned Shorts out, each a different moment." },
];

/** One-tap requests, added to the prompt as plain words (the editor understands them like typed ones). */
const QUICK: Record<ComposerMode, string[]> = {
  edit: ["Cut the pauses and filler words", "Start with the strongest moment", "Make it 30 seconds", "Big bold captions", "Add music and sound effects", "More zooms and energy", "Add B-roll"],
  enhance: ["Highlight the key words", "Captions at the top", "Bigger captions", "No emojis", "Calm, minimal look"],
  shorts: ["The most useful tips", "The funniest moments", "Strong hooks only", "Stories that stand alone"],
};

const DROP: Record<ComposerMode, { title: string; sub: string }> = {
  edit: { title: "Drop your raw clips here", sub: "or click to choose files · paste a link with the link button · or one voiceover, for Archive" },
  enhance: { title: "Drop your finished video here", sub: "your cut and sound stay exactly as they are" },
  shorts: { title: "Drop one long video here", sub: "a podcast, interview or vlog: an upload or a Drive, Dropbox or direct link · up to your plan's minutes" },
};

const PLACEHOLDER: Record<ComposerMode, string> = {
  edit: "Tell the AI what you want, or just hit Create. e.g. “30-second reel, open on the funniest part, big captions”",
  enhance: "Anything specific? e.g. “highlight key words in yellow” or “captions at the top”",
  shorts: "What should the Shorts be about? Optional, e.g. “the best tips” or “funniest moments”",
};

/** The composer: a mode, clips or links, a prompt with quick requests, and the few settings worth showing. */
export const Composer = forwardRef<
  ComposerHandle,
  {
    plan: ComposerPlan;
    initialPrompt?: string;
    initialStyle?: Vibe | "auto";
    initialLink?: string;
    initialCaption?: CaptionStyleId;
    initialMode?: "edit" | "enhance";
    initialFormat?: string;
    onModeChange?: (mode: ComposerMode) => void;
    onFormatChange?: (id: string) => void;
    onCaptionChange?: (id: CaptionStyleId | "auto") => void;
    /** The reference video's name while one is chosen (null when none). */
    onReferenceChange?: (name: string | null) => void;
    onStageChange?: (stage: ComposerStage) => void;
  }
>(function Composer({ plan, initialPrompt = "", initialStyle = "auto", initialLink, initialCaption, initialMode = "edit", initialFormat, onModeChange, onFormatChange, onCaptionChange, onReferenceChange, onStageChange }, ref) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const refInput = useRef<HTMLInputElement>(null);
  const [reference, setReference] = useState<Reference | null>(null);
  const [refLinkDraft, setRefLinkDraft] = useState("");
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
  const [language, setLanguage] = useState<CaptionLanguage | "original">("original");
  const [mode, setModeState] = useState<ComposerMode>(initialMode);
  const [music, setMusic] = useState<MusicMode>("auto");
  const [sfx, setSfx] = useState(true);
  const [broll, setBroll] = useState(true);
  const [emojis, setEmojis] = useState(true);
  const [zooms, setZooms] = useState(true);
  const [variations, setVariations] = useState(1);
  const [shortsCount, setShortsCount] = useState(3);

  const [formatId, setFormatId] = useState(initialFormat ?? (initialMode === "enhance" ? "polish" : "auto"));
  const voiceBase = useRef<string | null>(null);

  /** A style card sets everything at once; Options can still fine-tune it. */
  const pickFormat = useCallback((f: Format) => {
    setFormatId(f.id);
    setStyle(f.vibe);
    setLength(f.length === "auto" ? "auto" : (String(f.length) as Length));
    setAnimation(f.animation);
    setGraphics(f.graphics);
    setCaptionsOn(true);
    setCaptionStyle(f.captions);
    if (f.sfx !== undefined) setSfx(f.sfx);
    setModeState(f.mode);
  }, []);
  const setMode = useCallback(
    (m: ComposerMode) => {
      if (m === "enhance") pickFormat(formatById("polish"));
      else if (m === "edit") {
        if (formatById(formatId).mode !== "edit") pickFormat(formatById("auto"));
        setModeState("edit");
      } else {
        // Shorts: KivoEdit finds the moments; the style follows the footage, 45-second Shorts unless asked.
        setFormatId("auto");
        setStyle("auto");
        setLength("auto");
        setAnimation("medium");
        setGraphics("subtle");
        setCaptionsOn(true);
        setModeState("shorts");
      }
    },
    [formatId, pickFormat],
  );
  useEffect(() => {
    if (initialFormat) pickFormat(formatById(initialFormat));
  }, [initialFormat, pickFormat]);
  useEffect(() => onModeChange?.(mode), [mode, onModeChange]);
  useEffect(() => onFormatChange?.(formatId), [formatId, onFormatChange]);
  useEffect(() => onCaptionChange?.(captionStyle), [captionStyle, onCaptionChange]);
  useEffect(() => onReferenceChange?.(reference?.name ?? null), [reference, onReferenceChange]);

  /** A reference sets the style, so a picked template steps aside (and picking a template drops the reference). */
  const chooseReference = useCallback(
    async (next: Reference) => {
      setError(null);
      setReference((old) => {
        if (old?.preview) URL.revokeObjectURL(old.preview);
        return next;
      });
      if (mode === "edit" && formatId !== "auto") pickFormat(formatById("auto"));
      if (next.preview) {
        const d = await readDuration(next.preview);
        setReference((r) => (r && r.preview === next.preview ? { ...r, duration: d } : r));
      }
    },
    [mode, formatId, pickFormat],
  );
  const referenceFromFile = (file: File) => {
    if (!isVideo(file)) return setError({ message: "Pick a video file as your reference." });
    if (file.size > MAX_REFERENCE_BYTES) return setError({ message: "That reference is larger than 1 GB. A short clip of the style you like is enough." });
    void chooseReference({ file, url: null, name: file.name, preview: URL.createObjectURL(file), duration: null });
  };
  const referenceFromLink = () => {
    const v = refLinkDraft.trim();
    if (!v) return;
    let u: URL;
    try {
      u = new URL(v);
      if (!/^https?:$/.test(u.protocol)) throw new Error();
    } catch {
      setError({ message: "That doesn't look like a link. Paste a full https:// link to the video." });
      return;
    }
    void chooseReference({ file: null, url: v, name: u.hostname.replace(/^www\./, ""), preview: null, duration: null });
    setRefLinkDraft("");
  };
  const clearReference = () =>
    setReference((old) => {
      if (old?.preview) URL.revokeObjectURL(old.preview);
      return null;
    });

  const [phase, setPhase] = useState<"idle" | "creating" | "uploading" | "preparing" | "starting">("idle");
  /** Each file's upload: clips by key, the style reference as "__reference". */
  const [up, setUp] = useState<Record<string, FileUp>>({});
  /** Upload speed, bytes a second over the last few seconds (null until it settles). */
  const [bps, setBps] = useState<number | null>(null);
  // Progress events arrive many times a second per file: bytes collect here and reach the screen 4 times a second.
  const meter = useRef<{ loaded: Record<string, number>; sent: number; samples: Sample[]; timer: number | null }>({ loaded: {}, sent: 0, samples: [], timer: null });
  const attempt = useRef<Attempt | null>(null);
  /** The signature of a Create that can pick up where it stopped (state, so the button can say Try again). */
  const [resumeSig, setResumeSig] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; upgrade?: boolean } | null>(null);
  // A note about the last thing tried (a file that can't go in, a Create that failed) goes once another tab or style is
  // picked: what's under the box is then about what's on screen.
  useEffect(() => setError(null), [mode, formatId]);

  useImperativeHandle(ref, () => ({
    pickFormat: (id) => {
      if (id !== "auto") clearReference();
      pickFormat(formatById(id));
    },
    openReference: () => refInput.current?.click(),
    pickCaption: (id) => {
      setCaptionsOn(true);
      setCaptionStyle(id);
    },
  }));

  useEffect(() => () => clips.forEach((c) => URL.revokeObjectURL(c.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const addFiles = useCallback(
    async (list: FileList | File[]) => {
      const files = [...list];
      if (files.some((f) => f.type.startsWith("audio/") && !isAudio(f))) return setError({ message: "A voiceover can be an MP3, M4A, WAV, AAC, OGG or FLAC file." });
      const videos = files.filter(isVideo);
      // A voiceover is the video's only clip, made in Archive (the server holds to the same rule).
      const voices = files.filter(isAudio);
      if (voices.length && mode !== "edit") {
        if (!videos.length) setError({ message: "A voiceover alone works in AI edit, with the Archive style." });
      } else if (voices.length && (voices.length > 1 || videos.length || clips.length || links.length)) {
        return setError({ message: "A voiceover makes the whole video on its own, in Archive. Add one audio file and nothing else." });
      }
      if (videos.length && clips.some((c) => c.audio)) return setError({ message: "This video is made from your voiceover alone. Remove it to add video clips." });
      const voice = mode === "edit" ? voices.slice(0, 1) : [];
      const added = [...voice, ...videos].map((file) => ({ key: `${file.name}-${file.size}-${file.lastModified}`, file, url: URL.createObjectURL(file), duration: null as number | null, audio: isAudio(file) }));
      if (!added.length) return;
      if (voice.length) {
        setError(null);
        pickFormat(formatById("archive"));
      }
      setClips((prev) => {
        const seen = new Set(prev.map((c) => c.key));
        return [...prev, ...added.filter((c) => !seen.has(c.key))];
      });
      for (const c of added) {
        const d = await readDuration(c.url);
        setClips((prev) => prev.map((p) => (p.key === c.key ? { ...p, duration: d } : p)));
      }
    },
    [clips, links, mode, pickFormat],
  );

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
    if (clips.some((c) => c.audio)) return setError({ message: "This video is made from your voiceover alone. Remove it to add links." });
    setError(null);
    setLinks((l) => (l.includes(v) ? l : [...l, v]));
    setLinkDraft("");
  };

  const addQuick = (text: string) => {
    setPrompt((p) => {
      const t = p.trim();
      if (t.toLowerCase().includes(text.toLowerCase())) return p;
      return t ? `${t.replace(/[.,;]$/, "")}, ${text.charAt(0).toLowerCase()}${text.slice(1)}` : text;
    });
    textRef.current?.focus();
  };

  const takes = mode === "shorts" ? shortsCount : variations;
  const total = clips.reduce((s, c) => s + (c.duration ?? 0), 0);
  const tooMuch = total > plan.maxFootageMinutes * 60;
  const tooMany = clips.length + links.length > plan.maxClips;
  const busy = phase !== "idle";
  const hasMedia = clips.length + links.length > 0;
  const stage: ComposerStage = busy ? "sending" : error ? "error" : dragging ? "drag" : hasMedia ? "ready" : "empty";
  useEffect(() => onStageChange?.(stage), [stage, onStageChange]);
  const outOfVideos = plan.remaining < takes;
  const voice = clips.find((c) => c.audio) ?? null;
  // A voiceover alone is made in Archive, in AI edit (picking another style or tab after adding one leaves it stuck).
  const voiceOff = Boolean(voice) && (mode !== "edit" || formatId !== "archive");
  const canSubmit = hasMedia && !busy && !tooMuch && !tooMany && !outOfVideos && !voiceOff && (links.length === 0 || rights);
  // Add captions keeps the user's own cut, so a style reference sits out there (and comes back on the other tabs).
  const styleRef = mode === "enhance" ? null : reference;
  const refFile = styleRef?.file ?? null;
  const totalBytes = clips.reduce((s, c) => s + c.file.size, 0) + (refFile?.size ?? 0);
  const sentBytes = clips.reduce((s, c) => s + Math.min(c.file.size, up[c.key]?.loaded ?? 0), 0) + (refFile ? Math.min(refFile.size, up.__reference?.loaded ?? 0) : 0);
  const overall = sentBytes / (totalBytes || 1);
  /** What a Create sends: the same files, links and reference can pick up a Create that stopped. */
  const sendSig = [...clips.map((c) => c.key), ...links, `ref:${styleRef?.file ? fileKey(styleRef.file) : (styleRef?.url ?? "")}`].join("\n");
  const canResume = resumeSig === sendSig;

  const fmtCard = formatById(formatId);
  // How long the edit will take, before it's made: the footage, the look and the edits ahead of it (lib/job-live.ts).
  const [estimate, setEstimate] = useState<{ low: number; high: number; ahead: number } | null>(null);
  const footage = clips.length > 0 && links.length === 0 && clips.every((c) => c.duration !== null) ? total : null;
  const lookFmt = mode === "shorts" ? null : fmtCard;
  const estimateBody = hasMedia
    ? JSON.stringify({
        seconds: footage,
        // Add captions keeps the whole cut; Shorts are about 45 s each; an AI-decided length is at most a minute.
        length: mode === "enhance" ? footage : length !== "auto" ? Number(length) : mode === "shorts" ? 45 : footage !== null ? Math.min(footage, 60) : null,
        design: lookFmt?.design ?? null,
        cutfx: Boolean(lookFmt?.fx?.outline || lookFmt?.fx?.clones),
        intro: Boolean(lookFmt?.fx?.intro),
        takes,
        reference: Boolean(styleRef),
      })
    : null;
  useEffect(() => {
    if (!estimateBody) return setEstimate(null);
    let live = true;
    const t = setTimeout(() => {
      api<{ eta: { low: number; high: number }; wait: { low: number; high: number } | null; ahead: number }>("/api/estimate", { body: JSON.parse(estimateBody) })
        .then((r) => live && setEstimate({ low: r.eta.low + (r.wait?.low ?? 0), high: r.eta.high + (r.wait?.high ?? 0), ahead: r.ahead }))
        .catch(() => live && setEstimate(null));
    }, 500);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [estimateBody]);

  const flushMeter = () => {
    const m = meter.current;
    m.timer = null;
    const now = performance.now();
    m.samples = keepSamples([...m.samples, { at: now, bytes: m.sent }], now);
    setBps(speedOf(m.samples));
    setUp((u) => {
      const next = { ...u };
      for (const [k, loaded] of Object.entries(m.loaded)) {
        const f = next[k];
        if (!f || f.state === "done" || f.state === "failed") continue;
        // Bytes flowing again after a dropped connection: it's uploading, not waiting to retry.
        const state = f.state === "retrying" && loaded > 0 ? "uploading" : f.state;
        if (f.loaded !== loaded || state !== f.state) next[k] = { state, loaded };
      }
      return next;
    });
  };
  const onBytes = (key: string, loaded: number) => {
    const m = meter.current;
    m.sent += Math.max(0, loaded - (m.loaded[key] ?? 0));
    m.loaded[key] = loaded;
    m.timer ??= window.setTimeout(flushMeter, 250);
  };
  const mark = (key: string, f: FileUp) => {
    meter.current.loaded[key] = f.loaded;
    setUp((u) => ({ ...u, [key]: f }));
  };
  /** Send one file, retrying a dropped connection (lib/client-api.ts); its state shows on its thumbnail. */
  const send = async (key: string, url: string, file: File, contentType: string) => {
    mark(key, { state: "uploading", loaded: 0 });
    await uploadFile(url, file, contentType, (loaded) => onBytes(key, loaded), { onRetry: () => mark(key, { state: "retrying", loaded: 0 }) });
    mark(key, { state: "done", loaded: file.size });
  };

  const submit = async () => {
    if (!canSubmit) return;
    setError(null);
    const fmt = mode === "shorts" ? null : fmtCard;
    const prev = attempt.current;
    let a = prev && prev.sig === sendSig && Date.now() - prev.at < RESUME_MS ? prev : null;
    try {
      if (!a) {
        setPhase("creating");
        setUp({});
        const title = (prompt.trim() || (mode === "shorts" ? "Shorts" : fmt && fmt.id !== "auto" ? fmt.label : "")).slice(0, 60);
        const { id } = await api<{ id: string }>("/api/projects", { body: { title: title || undefined } });
        a = attempt.current = { sig: sendSig, at: Date.now(), projectId: id, uploads: null, sent: new Set(), completed: false, linksAdded: false, reference: null };
      }
      const run = a;
      const id = run.projectId;
      meter.current = { loaded: {}, sent: 0, samples: [], timer: null };
      setBps(null);
      const failed: Error[] = [];
      if (clips.length && !run.completed) {
        run.uploads ??= (
          await api<{ uploads: UploadSlot[] }>(`/api/projects/${id}/uploads`, {
            body: { files: clips.map((c) => ({ name: c.file.name, size: c.file.size, type: c.file.type || (c.audio ? "audio/mpeg" : "video/mp4") })) },
          })
        ).uploads;
        const slots = run.uploads;
        setPhase("uploading");
        setUp((u) => ({
          ...u,
          ...Object.fromEntries(clips.map((c) => [c.key, run.sent.has(c.key) ? { state: "done", loaded: c.file.size } : { state: "waiting", loaded: 0 }])),
        }));
        // Three at a time; one that fails doesn't stop the rest, so trying again sends only what's missing.
        const todo = clips.map((_, i) => i).filter((i) => !run.sent.has(clips[i]!.key));
        let next = 0;
        const lane = async () => {
          while (next < todo.length) {
            const i = todo[next++]!;
            const clip = clips[i]!;
            try {
              await send(clip.key, slots[i]!.uploadUrl, clip.file, slots[i]!.contentType);
              run.sent.add(clip.key);
            } catch (e) {
              mark(clip.key, { state: "failed", loaded: 0 });
              failed.push(e instanceof Error ? e : new Error(String(e)));
            }
          }
        };
        await Promise.all(Array.from({ length: Math.min(3, todo.length) }, lane));
      }
      // The reference goes up on its own: it's studied for its style, never cut into the video.
      if (styleRef?.file && !run.reference) {
        setPhase("uploading");
        const r = await api<{ key: string; uploadUrl: string; contentType: string }>(`/api/projects/${id}/reference`, {
          body: { name: styleRef.file.name, size: styleRef.file.size, type: styleRef.file.type || "video/mp4" },
        });
        try {
          await send("__reference", r.uploadUrl, styleRef.file, r.contentType);
          run.reference = { key: r.key, name: styleRef.name };
        } catch (e) {
          mark("__reference", { state: "failed", loaded: 0 });
          failed.push(e instanceof Error ? e : new Error(String(e)));
        }
      } else if (styleRef?.url) run.reference = { url: styleRef.url, name: styleRef.name };
      if (failed.length) throw failed.length === 1 ? failed[0] : new UploadError(`${failed.length} uploads didn't finish. Check your connection`, true);
      setPhase("preparing");
      if (clips.length && !run.completed) {
        await api(`/api/projects/${id}/uploads/complete`, { body: { assetIds: run.uploads!.map((u) => u.assetId) } });
        run.completed = true;
      }
      if (links.length && !run.linksAdded) {
        await api(`/api/projects/${id}/links`, { body: { urls: links, rightsConfirmed: rights } });
        run.linksAdded = true;
      }
      setPhase("starting");
      await api(`/api/projects/${id}/generate`, {
        body: {
          // What the user said, and the style's brief as separate guidance (never shown as their words or on screen).
          prompt: prompt.trim().slice(0, 1000) || undefined,
          brief: fmt?.brief || undefined,
          format: fmt && fmt.id !== "auto" ? fmt.label : mode === "shorts" ? "Shorts" : undefined,
          design: fmt?.design ?? "none",
          fx: fmt?.fx,
          musicMood: fmt?.musicMood,
          vibe: style,
          length: length === "auto" ? "auto" : Number(length),
          aspect: mode === "shorts" ? "9:16" : aspect,
          animation,
          graphics,
          music,
          sfx,
          broll,
          emojis,
          zooms,
          variations: takes,
          mode,
          captionLanguage: captionsOn && language !== "original" ? language : undefined,
          captions: captionStyle === "auto" && captionsOn ? undefined : { enabled: captionsOn, style: captionStyle === "auto" ? "bold" : captionStyle },
          reference: run.reference ?? undefined,
        },
      });
      attempt.current = null;
      setResumeSig(null);
      router.push(`/app/p/${id}`);
      router.refresh();
    } catch (e) {
      setPhase("idle");
      const message = e instanceof Error ? e.message : "Something went wrong.";
      // The project is gone (deleted in another tab): the next Create starts afresh.
      if (e instanceof ApiError && e.status === 404) attempt.current = null;
      // Storage doesn't have files this page thought it sent: they all go again (to the same links).
      if (e instanceof ApiError && /uploads didn't finish/.test(message) && attempt.current) attempt.current.sent = new Set();
      setResumeSig(attempt.current?.sig ?? null);
      setError({
        message: e instanceof UploadError && attempt.current ? `${message.replace(/[.\s]+$/, "")}. Press Try again to pick up where it stopped: files already sent won't upload again.` : message,
        upgrade: e instanceof ApiError && ["quota", "plan", "limit", "app_editor"].includes(e.code ?? ""),
      });
      if (isPaywallError(e)) openPaywall({ reason: e.code as PaywallReason, message: e.message });
    }
  };

  // Closing the tab mid-upload loses it: the browser asks first.
  useEffect(() => {
    if (phase !== "uploading") return;
    const stay = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [phase]);
  useEffect(() => () => void (meter.current.timer && clearTimeout(meter.current.timer)), []);

  const modeInfo = MODES.find((m) => m.id === mode)!;
  const createLabel =
    phase === "creating"
      ? "Setting up"
      : phase === "uploading"
        ? `Uploading ${Math.round(overall * 100)}%`
        : phase === "preparing"
          ? "Preparing"
          : phase === "starting"
            ? "Starting"
            : canResume
              ? "Try again"
              : mode === "shorts" ? `Create ${shortsCount} Shorts` : variations > 1 ? `Create ${variations}` : "Create";

  return (
    <div className="w-full">
      <div
        className={cx(
          "relative rounded-[22px] p-2 shadow-[0_30px_80px_-40px_rgb(12_12_12/0.2)] transition",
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
          <div className="pointer-events-none absolute inset-2 z-10 flex flex-col items-center justify-center rounded-[16px] border-2 border-dashed border-snow/40 bg-white/90 text-snow">
            <IconUpload className="size-8" />
            <p className="mt-2 text-sm font-medium">Drop your {mode === "shorts" ? "video" : "clips"}</p>
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={mode === "edit" ? `${VIDEO_ACCEPT},${AUDIO_ACCEPT}` : VIDEO_ACCEPT}
          multiple={mode !== "shorts"}
          hidden
          onChange={(e) => {
            if (e.target.files) void addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={refInput}
          type="file"
          accept="video/*,.mov,.mkv"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) referenceFromFile(f);
            e.target.value = "";
          }}
        />

        {/* What KivoEdit makes: three modes, each with its own gallery below the composer. */}
        <div role="tablist" aria-label="What do you want to make?" className="no-scrollbar flex gap-1 overflow-x-auto rounded-[16px] bg-surface p-1">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={mode === m.id}
              disabled={busy}
              onClick={() => mode !== m.id && setMode(m.id)}
              className={cx(
                "h-10 flex-1 shrink-0 whitespace-nowrap rounded-[12px] px-3.5 text-[14px] font-semibold transition",
                mode === m.id ? "bg-white text-snow shadow-[0_1px_3px_rgb(12_12_12/0.12),0_0_0_1px_rgb(12_12_12/0.06)]" : "text-faint hover:text-snow",
              )}
            >
              <span className="sm:hidden">{m.short}</span>
              <span className="hidden sm:inline">{m.label}</span>
            </button>
          ))}
        </div>
        <p className="px-3 pb-1 pt-2.5 text-[13px] text-fog">{modeInfo.hint}</p>

        {(clips.length > 0 || links.length > 0 || styleRef) && (
          <div className="no-scrollbar flex gap-2 overflow-x-auto px-2 pb-1 pt-2">
            {styleRef && (
              <div className="group relative w-[58px] shrink-0" title={`Style reference: ${styleRef.name}`}>
                <div className="relative flex aspect-[9/16] items-center justify-center overflow-hidden rounded-lg bg-deep ring-2 ring-snow ring-offset-1 ring-offset-white">
                  {styleRef.preview ? <video src={`${styleRef.preview}#t=0.5`} muted playsInline preload="metadata" className="size-full object-cover opacity-80" /> : <IconLink className="size-5 text-white/80" />}
                  <span className="absolute inset-x-0 top-0 bg-deep/85 py-0.5 text-center text-[9px] font-bold uppercase tracking-wide text-white">Style</span>
                  {styleRef.duration !== null && <span className="absolute bottom-0.5 right-0.5 rounded bg-white/90 px-1 font-mono text-[9px] text-ink">{fmtDur(styleRef.duration)}</span>}
                  {styleRef.file && <UploadMark f={up.__reference} size={styleRef.file.size} name={styleRef.file.name} />}
                </div>
                {!busy && (
                  <button
                    type="button"
                    aria-label="Remove the style reference"
                    onClick={clearReference}
                    className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-deep text-white opacity-0 shadow transition group-hover:opacity-100 focus:opacity-100"
                  >
                    <IconX className="size-3" />
                  </button>
                )}
              </div>
            )}
            {styleRef && (clips.length > 0 || links.length > 0) && <span aria-hidden className="my-2 w-px shrink-0 bg-edge" />}
            {clips.map((c) => (
              <div key={c.key} className="group relative w-[58px] shrink-0">
                <div className="relative aspect-[9/16] overflow-hidden rounded-lg bg-night-4">
                  {c.audio ? (
                    <div className="flex size-full flex-col items-center justify-center gap-1 bg-night-3 text-snow">
                      <IconWave className="size-5" />
                      <span className="text-[10px] font-semibold">Voiceover</span>
                    </div>
                  ) : (
                    <video src={`${c.url}#t=0.5`} muted playsInline preload="metadata" className="size-full object-cover" />
                  )}
                  {c.duration !== null && <span className="absolute bottom-0.5 right-0.5 rounded bg-white/90 px-1 font-mono text-[9px] text-ink">{fmtDur(c.duration)}</span>}
                  <UploadMark f={up[c.key]} size={c.file.size} name={c.file.name} />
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
            {!busy && mode !== "shorts" && (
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
            className="mx-2 mt-1 flex w-[calc(100%-1rem)] flex-col items-center justify-center rounded-[18px] border-2 border-dashed border-edge-2 bg-night-3/60 px-4 py-8 text-center transition hover:border-snow/30 hover:bg-surface"
          >
            <span className="flex size-11 items-center justify-center rounded-2xl bg-volt text-white btn-glow">
              <IconUpload className="size-5" />
            </span>
            <span className="mt-3 text-[15px] font-semibold text-snow">{styleRef ? "Now drop the footage to edit" : DROP[mode].title}</span>
            <span className="mt-0.5 text-[13px] text-fog">{styleRef ? `it will be edited like ${styleRef.name}` : DROP[mode].sub}</span>
          </button>
        )}
        {!hasMedia && !reference && mode !== "enhance" && (
          <div className="px-3 pt-2 text-center text-[13px] text-fog">
            Seen an edit you love?{" "}
            <button type="button" disabled={busy} onClick={() => refInput.current?.click()} className="font-semibold text-snow underline decoration-edge-2 underline-offset-4 hover:decoration-snow">
              Edit like that video
            </button>
          </div>
        )}

        {/* What's chosen so far, in words: the style card (or the caption look) the gallery below sets. */}
        <div className="flex flex-wrap items-center gap-1.5 px-3 pt-3 text-[13px]">
          {styleRef && <Chip label="Edit like" value={styleRef.name.length > 28 ? `${styleRef.name.slice(0, 26)}…` : styleRef.name} onClear={busy ? undefined : clearReference} />}
          {mode === "edit" && !reference && (
            <Chip label="Template" value={fmtCard.id === "auto" ? "AI decides" : fmtCard.label} buddy={buddyOfFormat(fmtCard)} onClear={fmtCard.id === "auto" ? undefined : () => pickFormat(formatById("auto"))} />
          )}
          {mode !== "edit" && <Chip label="Captions" value={!captionsOn ? "Off" : captionStyle === "auto" ? "Match my video" : CAPTION_STYLES[captionStyle].label} onClear={captionStyle === "auto" ? undefined : () => setCaptionStyle("auto")} />}
          {language !== "original" && captionsOn && <Chip label="Language" value={LANGUAGE_NAMES[language]} onClear={() => setLanguage("original")} />}
          {mode === "shorts" && <Chip label="Shorts" value={`${shortsCount} × ${length === "auto" ? "~45" : length}s`} />}
        </div>

        <textarea
          ref={textRef}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={enterToSubmit(() => void submit(), { modifier: true })}
          rows={2}
          maxLength={1000}
          placeholder={PLACEHOLDER[mode]}
          aria-label="What you want (optional)"
          className="block min-h-[84px] w-full resize-none bg-transparent px-3.5 pb-1 pt-2.5 text-[16px] text-snow outline-none placeholder:text-faint sm:min-h-0 sm:text-[15px]"
        />

        <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-2.5 pb-2.5">
          {QUICK[mode].map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => addQuick(q)}
              disabled={busy}
              className="shrink-0 rounded-full border border-edge bg-white px-3 py-1.5 text-[12.5px] text-snow/80 transition hover:border-edge-2 hover:text-snow"
            >
              + {q}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-edge px-1.5 pb-1 pt-2">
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
          {mode !== "enhance" && (
            <Popover
              className="w-[320px]"
              trigger={(open) => (
                <button
                  type="button"
                  disabled={busy}
                  className={cx(
                    "inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition sm:px-3",
                    reference ? "border-snow bg-snow text-white" : open ? "border-snow/40 bg-white text-snow" : "border-edge bg-night-3 text-snow/90 hover:border-edge-2",
                  )}
                  aria-label="Edit like a video"
                  title="Edit like a video you love"
                >
                  <IconReference className="size-4" />
                  <span className="hidden sm:inline">{reference ? "Style added" : "Edit like a video"}</span>
                </button>
              )}
            >
              {(close) => (
                <div className="text-sm">
                  <p className="font-semibold text-snow">Edit like a video you love</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-fog">
                    KivoEdit studies how it&apos;s edited (the cut rhythm, speed ramps, flashes, colour, captions and music feel) and edits your footage the same way. The video itself never
                    appears in yours.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      refInput.current?.click();
                    }}
                    className="btn-primary mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold text-white"
                  >
                    <IconUpload className="size-4" /> {reference?.file ? "Choose another video" : "Upload the video"}
                  </button>
                  <div className="mt-2 flex items-center gap-1.5 rounded-full border border-edge bg-night-3 pl-3 pr-1">
                    <IconLink className="size-3.5 shrink-0 text-fog" />
                    <input
                      value={refLinkDraft}
                      onChange={(e) => setRefLinkDraft(e.target.value)}
                      onKeyDown={enterToSubmit(() => {
                        referenceFromLink();
                        close();
                      })}
                      placeholder="or paste a Drive, Dropbox or video link"
                      aria-label="Reference video link"
                      className="h-9 min-w-0 flex-1 bg-transparent text-[16px] text-snow outline-none placeholder:text-faint sm:text-[13px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        referenceFromLink();
                        close();
                      }}
                      className="h-7 rounded-full bg-deep px-3 text-xs font-semibold text-white"
                    >
                      Use
                    </button>
                  </div>
                  {reference && (
                    <button
                      type="button"
                      onClick={() => {
                        clearReference();
                        close();
                      }}
                      className="mt-3 text-[13px] font-medium text-fog underline underline-offset-4 hover:text-snow"
                    >
                      Remove {reference.name.length > 30 ? "the reference" : reference.name}
                    </button>
                  )}
                </div>
              )}
            </Popover>
          )}
          <span className="mx-0.5 h-5 w-px bg-edge" />
          {/* Shorts are always vertical. */}
          {mode !== "shorts" && (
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
          )}
          {mode === "edit" && (
            <Menu
              value={length}
              onChange={setLength}
              label={(v) => (v === "auto" ? "Auto length" : `${v}s`)}
              options={[{ value: "auto", label: "Auto", hint: "Based on your footage" }, ...(["15", "30", "45", "60", "90"] as const).map((v) => ({ value: v, label: `${v} seconds` }))]}
            />
          )}
          {mode === "shorts" && (
            <>
              <Menu
                value={String(shortsCount) as "2" | "3" | "4" | "5"}
                onChange={(v) => setShortsCount(Number(v))}
                label={(v) => `${v} Shorts`}
                options={(["2", "3", "4", "5"] as const).map((v) => ({ value: v, label: `${v} Shorts`, hint: `${v} videos from your plan` }))}
              />
              <Menu
                value={length}
                onChange={setLength}
                label={(v) => (v === "auto" ? "~45s each" : `${v}s each`)}
                options={[{ value: "auto", label: "About 45 seconds", hint: "Each moment as long as it needs" }, ...(["30", "45", "60"] as const).map((v) => ({ value: v, label: `${v} seconds each` }))]}
              />
            </>
          )}
          <Menu
            value={language}
            onChange={setLanguage}
            label={(v) => (v === "original" ? "Captions: as spoken" : `Captions: ${LANGUAGE_NAMES[v]}`)}
            options={[{ value: "original", label: "As spoken", hint: "Captions in the language of the video" }, ...CAPTION_LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l], hint: "Translated captions" }))]}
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
              {mode !== "enhance" && (
                <Row label="Animation">
                  <Seg value={animation} onChange={setAnimation} options={[{ value: "minimal", label: "Calm" }, { value: "medium", label: "Medium" }, { value: "max", label: "Max" }]} />
                </Row>
              )}
              <Row label="Motion graphics">
                <Seg value={graphics} onChange={setGraphics} options={[{ value: "off", label: "Off" }, { value: "subtle", label: "Subtle" }, { value: "rich", label: "Rich" }]} />
              </Row>
              <Row label="Music">
                <Seg value={music} onChange={setMusic} options={[{ value: "auto", label: "KivoEdit picks" }, { value: "original", label: "Original" }, { value: "none", label: "None" }]} />
              </Row>
              <Row label="Captions">
                <Toggle checked={captionsOn} onChange={setCaptionsOn} label="Captions" />
              </Row>
              {mode !== "enhance" && (
                <Row label="Sound effects">
                  <Toggle checked={sfx} onChange={setSfx} label="Sound effects" />
                </Row>
              )}
              <Row label="B-roll cutaways">
                <Toggle checked={broll} onChange={setBroll} label="B-roll cutaways" />
              </Row>
              <Row label="Emojis on captions">
                <Toggle checked={emojis} onChange={setEmojis} label="Emojis on captions" />
              </Row>
              <Row label="Auto zooms">
                <Toggle checked={zooms} onChange={setZooms} label="Auto zooms" />
              </Row>
              {mode === "edit" && (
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
              )}
            </div>
          </Popover>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className="btn-primary ml-auto flex h-9 items-center gap-2 rounded-full pl-4 pr-3 text-sm font-semibold text-white transition disabled:bg-night-4 disabled:text-fog disabled:shadow-none"
          >
            {busy ? <Spinner className="size-3.5" /> : null}
            {createLabel}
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
        <p className="sr-only" aria-live="polite">
          {phase === "creating" ? "Setting up your video" : phase === "uploading" ? "Uploading" : phase === "preparing" ? "Preparing your clips" : phase === "starting" ? "Starting the edit" : ""}
        </p>
        {busy ? (
          <UploadLine
            phase={phase}
            files={[...clips.map((c) => ({ key: c.key, size: c.file.size })), ...(refFile ? [{ key: "__reference", size: refFile.size }] : [])]}
            up={up}
            sent={sentBytes}
            total={totalBytes}
            bps={bps}
          />
        ) : error ? (
          <p className="text-danger">
            {error.message}{" "}
            {error.upgrade && (
              <button type="button" onClick={() => openPaywall({ reason: "upgrade" })} className="font-semibold text-snow underline">
                See plans
              </button>
            )}
          </p>
        ) : voiceOff ? (
          <p className="text-danger">
            A voiceover alone is made in Archive, the style with no one on screen.{" "}
            <button type="button" onClick={() => pickFormat(formatById("archive"))} className="font-semibold text-snow underline">
              Use Archive
            </button>
          </p>
        ) : tooMuch ? (
          <p className="text-danger">
            {fmtDur(total)} of footage — the {plan.name} plan allows {plan.maxFootageMinutes} min per video.
          </p>
        ) : tooMany ? (
          <p className="text-danger">The {plan.name} plan allows {plan.maxClips} clips or links per video.</p>
        ) : outOfVideos && plan.noPlan ? (
          <p className="text-fog">
            Start the ${TRIAL.price} trial to make this video: {TRIAL.days} days of {PLANS[TRIAL.plan].name}, cancel anytime.{" "}
            <button type="button" onClick={() => openPaywall({ reason: "quota" })} className="font-semibold text-snow underline">
              Start for ${TRIAL.price}
            </button>
          </p>
        ) : outOfVideos ? (
          <p className="text-fog">
            {mode === "shorts" ? `${shortsCount} Shorts use ${shortsCount} videos and you have ${plan.remaining} left.` : "You're out of videos on this plan."}{" "}
            <Link href="/app/billing" className="text-snow underline">
              Upgrade
            </Link>
          </p>
        ) : hasMedia ? (
          <p className="text-fog">
            {voice ? <IconWave className="mr-1 inline size-3.5" /> : <IconFilm className="mr-1 inline size-3.5" />}
            {voice ? `Voiceover · ${fmtDur(total)} · Archive makes the film` : clips.length > 0 && `${clips.length} clip${clips.length > 1 ? "s" : ""} · ${fmtDur(total)}`}
            {clips.length > 0 && links.length > 0 && " · "}
            {links.length > 0 && `${links.length} link${links.length > 1 ? "s" : ""}`}
            {mode === "shorts" && ` · ${shortsCount} Shorts use ${shortsCount} videos`}
            {plan.directedLeft === 0 && (
              <span title="You've used your plan's AI-directed videos, so a video of someone talking gets the standard AI edit until they come back. See Plan & billing.">
                {" · AI director: none left"}
              </span>
            )}
            {estimate && (
              <span title="Learned from recent edits: the footage's length, the look and the edits ahead of yours">
                {` · takes ${aboutLabel(estimate.low, estimate.high)}`}
                {estimate.ahead > 0 && ` (${estimate.ahead} ${estimate.ahead === 1 ? "edit" : "edits"} ahead of yours)`}
              </span>
            )}
            <span className="hidden sm:inline">{" · ⌘/Ctrl + Enter to create"}</span>
          </p>
        ) : null}
      </div>
    </div>
  );
});

/** A file's upload on its thumbnail: a veil that lifts as it goes up, then a tick (or a red mark if it failed). */
function UploadMark({ f, size, name }: { f: FileUp | undefined; size: number; name: string }) {
  if (!f) return null;
  if (f.state === "done")
    return (
      <span className="absolute right-0.5 top-0.5 flex size-4 items-center justify-center rounded-full bg-volt text-white shadow-sm" title={`${name} uploaded`}>
        <IconCheck className="size-2.5" strokeWidth={3} />
        <span className="sr-only">{name} uploaded</span>
      </span>
    );
  if (f.state === "failed")
    return (
      <>
        <span aria-hidden className="absolute inset-0 bg-danger/20" />
        <span className="absolute right-0.5 top-0.5 flex size-4 items-center justify-center rounded-full bg-danger text-[10px] font-bold text-white" title={`${name} didn't upload`}>
          !<span className="sr-only">{name} didn&apos;t upload</span>
        </span>
      </>
    );
  const pct = Math.min(100, Math.round((f.loaded / (size || 1)) * 100));
  return (
    <>
      {/* The part still to send, veiled: scaled, not resized, so it costs nothing to animate. */}
      <span aria-hidden className="absolute inset-0 origin-top bg-white/75 transition-transform duration-300" style={{ transform: `scaleY(${1 - pct / 100})` }} />
      <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-mono text-[10px] font-semibold text-ink">
        {f.state === "waiting" ? "Next" : f.state === "retrying" ? "Retry" : `${pct}%`}
      </span>
    </>
  );
}

/** Under the composer while it sends: files up so far, bytes, speed and time left, then what happens next. */
function UploadLine({
  phase,
  files,
  up,
  sent,
  total,
  bps,
}: {
  phase: string;
  files: Array<{ key: string; size: number }>;
  up: Record<string, FileUp>;
  sent: number;
  total: number;
  bps: number | null;
}) {
  if (phase === "creating") return <p className="text-fog">Setting up your video…</p>;
  if (phase === "preparing") return <p className="text-fog">All sent. Preparing your clips…</p>;
  if (phase === "starting") return <p className="text-fog">Starting the edit…</p>;
  const done = files.filter((f) => up[f.key]?.state === "done").length;
  const retrying = files.some((f) => up[f.key]?.state === "retrying");
  const left = timeLeft(total - sent, bps);
  const parts = [
    files.length > 1 && `${done} of ${files.length} sent`,
    `${fmtBytes(sent)} of ${fmtBytes(total)}`,
    bps !== null && bps > 0 && fmtSpeed(bps),
    left,
  ].filter(Boolean);
  return (
    <p className="text-fog">
      <span className="tabular-nums">{parts.join(" · ")}</span>
      {retrying ? " · the connection dropped, trying again" : bps === 0 ? " · the connection has stalled" : ""}
      <span className="text-faint"> · keep this tab open</span>
    </p>
  );
}

function Chip({ label, value, onClear, buddy = null }: { label: string; value: string; onClear?: () => void; buddy?: ReturnType<typeof buddyOfFormat> }) {
  return (
    <span className={cx("inline-flex h-7 items-center gap-1.5 rounded-full bg-night-3 pr-1 text-[12.5px] ring-1 ring-edge", buddy ? "pl-1" : "pl-2.5")}>
      {buddy && <Kivo character={buddy} size={22} nap={false} tap={false} still className="-my-1" />}
      <span className="text-faint">{label}</span>
      <span className="font-semibold text-snow">{value}</span>
      {onClear ? (
        <button type="button" onClick={onClear} aria-label={`Clear ${label.toLowerCase()}`} className="flex size-5 items-center justify-center rounded-full text-fog hover:bg-white hover:text-snow">
          <IconX className="size-3" />
        </button>
      ) : (
        <span className="w-1" />
      )}
    </span>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-snow/80">{label}</span>
      {children}
    </div>
  );
}
