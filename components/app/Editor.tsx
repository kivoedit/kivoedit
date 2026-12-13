"use client";
import { enterToSubmit } from "@/lib/keys";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { isDesign } from "@/engine/design";
import { instantEdit } from "@/engine/instant";
import { partLabel, partSpan, replacePart, type Part } from "@/engine/part";
import { shotDuration, type Aspect, type EDL, type EditOptions, type ManualEdit } from "@/engine/types";
import { api, ApiError, type Me } from "@/lib/client-api";
import { isPaywallError, openPaywall, type PaywallReason } from "./Paywall";
import type { ProjectDetail } from "@/lib/projects";
import {
  IconArrowUp,
  IconChat,
  IconChevronDown,
  IconChevronLeft,
  IconCrop,
  IconDownload,
  IconExpand,
  IconFilm,
  IconMinus,
  IconMusic,
  IconMute,
  IconPause,
  IconPlay,
  IconPlus,
  IconPalette,
  IconSliders,
  IconSpark,
  IconType,
  IconVolume,
  IconX,
} from "../icons";
import { QualityChip } from "./QualityChip";
import { Button, Spinner, cx } from "../ui";
import { Popover, Seg } from "../ui-client";
import { MicButton } from "../MicButton";
import { buddyFor } from "../brand/buddy-art";
import { Kivo } from "../brand/Kivo";
import { fmt, TRACK } from "./edit/format";
import { useDraft } from "./edit/useDraft";
import type { PlayerHandle } from "./preview/PreviewPlayer";
import { composeEdits } from "@/engine/derive";
import { deriveSteps, useDraftEdl, usePreviewData } from "./preview/usePreview";
import { ReviewPrompt } from "./ReviewPrompt";
import { EditFailed, EditStatus, etaShort, runningLabel, useJobStatus } from "./EditStatus";

type Detail = ProjectDetail;
type Version = Detail["versions"][number];
type Timeline = Version["timeline"];

/** Quick fixes. `edit`: made by hand (instant in the preview, free) instead of by the AI. */
const FIXES: Array<{ fix: string; label: string; when?: (o: EditOptions | null) => boolean; edit?: ManualEdit }> = [
  { fix: "shorter", label: "Shorter" },
  { fix: "longer", label: "Longer" },
  { fix: "more_animation", label: "More motion" },
  { fix: "less_animation", label: "Calmer" },
  { fix: "new_music", label: "New music", edit: { music: { enabled: true, reroll: true }, summary: "New music" } },
  { fix: "captions_off", label: "Captions off", when: (o) => o?.captions?.enabled !== false, edit: { captions: { enabled: false }, summary: "Captions off" } },
  { fix: "captions_on", label: "Captions on", when: (o) => o?.captions?.enabled === false, edit: { captions: { enabled: true }, summary: "Captions on" } },
  { fix: "regenerate", label: "New take" },
];
/** One-tap requests for a part of the edit (the AI changes only that part). */
const PART_FIXES: Array<{ label: string; text: string; footage?: boolean }> = [
  { label: "Different shot", text: "Use a different shot here", footage: true },
  { label: "More motion", text: "More motion in this part" },
  { label: "Calmer", text: "Make this part calmer" },
  { label: "Add a callout", text: "Add a callout that names what's on screen" },
  { label: "Remove it", text: "Remove this part" },
];
/** "Remove this part", "cut it", "delete these shots": a free hand edit, in the preview at once. */
const REMOVE_PART = /^(please\s+)?(cut|remove|delete|drop|get rid of)(\s+(it|this|that|them|these|those|the))?(\s+(part|bit|section|shots?|clips?|ones?))?(\s+out)?\s*[.!]*$/i;
const capital = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** "1 shot", "3 shots". */
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

const SUGGESTIONS = ["Add a hook at the start", "Make it 20 seconds", "Captions in Spanish", "Start with the best shot", "Bigger captions", "Switch to square", "Remove the motion graphics"];

const KIND: Record<string, string> = { generate: "First edit", variation: "Variation", prompt: "Chat edit", fix: "Quick fix" };
const CLIP_COLORS = ["#8fb8ef", "#e9a0bd", "#8fd3b8", "#f0c48a", "#b6a6ec", "#88c6e8", "#efa98f", "#a9b8cc"];
const GFX_LABEL: Record<string, string> = { hook: "Hook", callout: "Callout", number: "Number", list: "List", emphasis: "Impact", cta: "End card", progress: "Progress" };
/** Timeline zoom steps: 100% fits the whole edit in view. */
const ZOOMS = [1, 1.5, 2, 3, 4];

/**
 * The heavy parts load only when they're used, so the editor opens fast on old phones: the WebGL live preview (when a
 * change plays before it renders), the Edit tools and the Style tab (when their tab opens). Pointing at a tab starts
 * its download; the live preview downloads once the page is idle (never on weak devices, which play the last render).
 */
const PreviewPlayer = dynamic(() => import("./preview/PreviewPlayer").then((m) => m.PreviewPlayer), { ssr: false });
const EditPanel = dynamic(() => import("./edit/EditPanel").then((m) => m.EditPanel), { ssr: false, loading: () => <PanelLoading what="the editing tools" /> });
const TimelineEditor = dynamic(() => import("./edit/TimelineEditor").then((m) => m.TimelineEditor), {
  ssr: false,
  loading: () => <div aria-hidden style={{ height: TRACK.ruler + TRACK.video + TRACK.gap * 2 + TRACK.text + TRACK.music }} />,
});
const StylePanel = dynamic(() => import("./StylePanel").then((m) => m.StylePanel), { ssr: false, loading: () => <PanelLoading what="the styles" /> });
const PREFETCH: Record<"chat" | "style" | "edit", () => void> = {
  chat: () => undefined,
  style: () => void import("./StylePanel"),
  edit: () => void Promise.all([import("./edit/EditPanel"), import("./edit/TimelineEditor")]),
};

function PanelLoading({ what }: { what: string }) {
  return (
    <div className="flex flex-1 items-center justify-center gap-2 p-6 text-sm text-fog">
      <Spinner className="size-4" /> Loading {what}…
    </div>
  );
}

export function Editor({ initial }: { initial: Detail }) {
  const router = useRouter();
  const [d, setD] = useState<Detail>(initial);
  const [me, setMe] = useState<Me | null>(null);
  const [selected, setSelected] = useState<string | null>(initial.currentVersionId ?? initial.versions[0]?.id ?? null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  /** Ask for a review once they download a finished video. */
  const [askReview, setAskReview] = useState(false);
  const [error, setError] = useState<{ message: string; upgrade?: boolean } | null>(null);
  const [time, setTime] = useState(0);
  const [panel, setPanel] = useState<"chat" | "style" | "edit">("chat");
  /** Phones: the panel is a sheet under the preview, folded down to its tabs and the chat box, or open. */
  const [sheet, setSheet] = useState<"peek" | "open">("peek");
  /** The sheet handle's swipe: where the press started (NaN when none), and whether it swiped (its click is skipped). */
  const swipe = useRef({ y: Number.NaN, swiped: false });
  const [selShot, setSelShot] = useState<number | null>(null);
  const [selGfx, setSelGfx] = useState<string | null>(null);
  /** Chat: a part of the edit picked on the timeline (shots, from 1). What you ask changes only that part. */
  const [part, setPart] = useState<Part | null>(null);
  /** Picking a part: the next taps on the timeline choose its first and last shot. */
  const [picking, setPicking] = useState(false);
  const pickFrom = useRef<number | null>(null);
  const voiceBase = useRef<string | null>(null);
  // The player on screen: the last render (<video>) or the live preview, driven the same way.
  const videoRef = useRef<PlayerHandle | null>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastCurrent = useRef(initial.currentVersionId);
  // Player and timeline view state (what you see, not what the edit is).
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [zoom, setZoom] = useState(1);
  const stageRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  const active = Boolean(d.job && (d.job.status === "queued" || d.job.status === "running"));

  const seek = useCallback((t: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = t;
    setTime(t);
  }, []);
  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => undefined);
    else v.pause();
  }, []);
  // Space plays and pauses, as in every editor, unless you are typing or on a control that uses it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A|SUMMARY)$/.test(t.tagName))) return;
      e.preventDefault();
      togglePlay();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay]);
  // Zoomed in, the timeline follows the playhead while the video plays.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || zoom === 1 || !playing) return;
    const x = (time / (videoRef.current?.duration || 1)) * el.scrollWidth;
    if (x < el.scrollLeft + 40 || x > el.scrollLeft + el.clientWidth - 40) el.scrollLeft = Math.max(0, x - el.clientWidth / 3);
  }, [time, zoom, playing]);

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
  // While it edits, only the job's status is asked for (useJobStatus: light, every 1.5 s) and the whole project once
  // it's over. Otherwise a quiet look every 10 s while the tab is in view, for changes made elsewhere (an AI agent,
  // another tab), and at once on coming back to it.
  useEffect(() => {
    if (active) return;
    const t = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 10_000);
    const onVisible = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh, active]);
  const jobStatus = useJobStatus(active ? (d.job?.id ?? null) : null, { end: () => void refresh(), planned: () => void refresh(), name: d.title });
  // Over, but the project hasn't caught up yet (that refresh failed): keep asking until it has.
  const jobOver = jobStatus?.s.status === "done" || jobStatus?.s.status === "failed";
  useEffect(() => {
    if (!active || !jobOver) return;
    const t = setInterval(() => void refresh(), 3000);
    return () => clearInterval(t);
  }, [active, jobOver, refresh]);
  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: "smooth" });
  }, [d.messages.length, active]);
  // The chat list mounts again when its tab or the phone sheet opens: start at the newest message.
  useEffect(() => {
    if (panel === "chat") chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight });
  }, [panel, sheet]);

  const version = d.versions.find((v) => v.id === selected) ?? d.versions[0] ?? null;
  /** Who answers in the chat: the style's knitted friend (components/brand/buddy-art.ts), or Kivo. */
  const voice = buddyFor((version?.options as EditOptions | undefined)?.design) ?? "kivo";
  const vOptions = (version?.options ?? d.options) as EditOptions | null;
  // A batch of Shorts from one long video: every take is its own Short.
  const shortsBatch = Boolean((d.options as EditOptions | null)?.shorts);
  const shortTakes = shortsBatch ? d.versions.filter((v) => v.kind === "generate" || v.kind === "variation").sort((a, b) => a.number - b.number) : [];
  // The timeline editor works on the version on screen; a new render switches it to the new version.
  // Editing goes on while a save renders (useDraft keeps changes made meanwhile on top of the new version).
  const draftApi = useDraft(panel === "edit" && version ? version.id : null);
  const editing = panel === "edit" && Boolean(draftApi.draft);
  const savingFrom = useRef<string | null>(null);
  const wasActive = useRef(active);
  useEffect(() => {
    // A save that ended without a new version (refused or failed): its changes are unsaved again.
    if (wasActive.current && !active && draftApi.saving && version?.id === savingFrom.current) draftApi.saveFailed();
    wasActive.current = active;
  }, [active, draftApi.saving, draftApi.saveFailed, version?.id]);

  // The live preview: the draft as it will render, or an AI change while it renders, played from the clips.
  const [noPreview, setNoPreview] = useState<string | null>(null);
  // Old devices (the lite tier, or no WebGL2) play the last render instead of the live compositor. Others fetch the
  // live preview's code once the page is idle, so it's ready when a change plays.
  useEffect(() => {
    if (document.documentElement.dataset.tier === "lite") return setNoPreview("lite device");
    if (typeof WebGL2RenderingContext === "undefined") return setNoPreview("no WebGL2");
    const load = () => void import("./preview/PreviewPlayer");
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    if (idle) idle(load, { timeout: 4000 });
    else setTimeout(load, 2500);
  }, []);
  const [showRender, setShowRender] = useState(false);
  const preview = usePreviewData(version && !noPreview ? version.id : null);
  const draftEdit = useMemo(() => (editing && draftApi.unrendered ? (draftApi.toEdit()?.edit ?? null) : null), [editing, draftApi.unrendered, draftApi.toEdit]);
  // The draft and the preview data must describe the same version (one may still be loading after a save).
  const sameBase = Boolean(preview.data && draftApi.tl && preview.data.versionId === draftApi.tl.versionId);
  const draftEdl = useDraftEdl(sameBase ? preview.data : null, draftEdit);
  // Changes made without the AI from the chat, a quick fix or the format picker ("bigger captions", "new music"), on
  // the version `from`: the first renders once `sent`, the others wait and then go as one. The preview plays them all
  // at once, one after another on that version, so you never wait to see a change or to make the next one.
  const [chain, setChain] = useState<{ from: string; edits: ManualEdit[]; sent: boolean } | null>(null);
  const lastChained = useRef<ReturnType<typeof deriveSteps>>(null);
  const chained = useMemo(() => {
    if (!chain) return (lastChained.current = null);
    // A new version (the first change rendered) while its preview data loads: the last result stays on screen.
    if (!preview.data || preview.data.versionId !== chain.from) return lastChained.current;
    return (lastChained.current = deriveSteps(preview.data, chain.edits) ?? lastChained.current);
  }, [chain, preview.data]);
  const plannedEdl = active && d.job?.planned && !draftEdl ? (d.job.planned.edl as EDL) : null;
  const instantEdl = !draftEdl && chain ? (chained?.edl ?? null) : null;
  const liveEdl = draftEdl ?? instantEdl ?? plannedEdl;
  // A style is drawn around the cut-out person, which needs the server's matte: an edit with one plays the last render.
  const previewable = !liveEdl?.design || !isDesign(liveEdl.design);
  const live = Boolean(liveEdl && preview.data && !noPreview && !showRender && previewable);
  // Under the player, the timeline of what it plays: a change still rendering shows its own shots and text.
  const shownTimeline = useMemo(
    () => (version && live && liveEdl && !editing ? liveTimeline(liveEdl, version.timeline, preview.data?.versionId === version.id ? preview.data.edl.shots : undefined) : (version?.timeline ?? null)),
    [version, live, liveEdl, editing, preview.data],
  );
  const timeRef = useRef(time);
  timeRef.current = time;
  // The last render's <video>: its picture covers the live preview until the preview's first frame.
  const lastVideo = useRef<HTMLVideoElement | null>(null);
  const wasLive = useRef(live);
  useEffect(() => {
    if (wasLive.current === live) return;
    wasLive.current = live;
    // Switching between the render and the live preview: stay at the same moment, paused. pause() also cancels the
    // autoplay of a render that lands, so it doesn't start by itself.
    setPlaying(false);
    const p = videoRef.current;
    // The render's own clock where it has one (timeupdate lags a playing video by up to a quarter second).
    const at = live && lastVideo.current ? lastVideo.current.currentTime : timeRef.current;
    if (p) {
      p.currentTime = Math.min(at, p.duration || at);
      p.pause();
    }
    // The preview has taken its cover (a child's effect runs first): let the old <video> go.
    if (live) lastVideo.current = null;
  }, [live]);
  useEffect(() => {
    setSelShot(null);
    setSelGfx(null);
    // Shot numbers belong to one version.
    setPart(null);
    setPicking(false);
  }, [version?.id]);
  const plan = me?.plan;
  const freeLeft = plan ? Math.max(0, plan.revisionsPerVideo - d.revisionsUsed) : null;
  // The plan's AI chat changes left in its window (lib/usage.ts quota): at none, requests in words wait for them to come
  // back, while quick fixes, the Style tab and the timeline keep working.
  const chatLeft = me?.usage.chat ? me.usage.chat.remaining : null;
  const chatHint = chatLeft === null ? "" : chatLeft === 0 ? "No AI chat changes left" : chatLeft <= 5 ? `${chatLeft} AI chat change${chatLeft === 1 ? "" : "s"} left` : "";
  const disabled = active || sending || !version;
  // A change of ours is rendering: more changes can be made (they wait for it), just not ones the AI makes.
  const handBusy = (active && !chain?.sent) || sending || !version;
  // A part is picked on the version's own timeline, so nothing may be rendering or waiting on top of it.
  const canPick = Boolean(version) && !active && !chain && panel === "chat";
  useEffect(() => {
    if (!canPick) setPicking(false);
  }, [canPick]);
  useEffect(() => {
    // A change started (it was asked with the part, or it changes the shots the part counted).
    if (active || chain) setPart(null);
  }, [active, chain]);
  const partAt = part && version ? partSpan(version.timeline.shots.map((s) => s.d), part) : null;
  // A talking edit is cut on the words: a part keeps its own footage.
  const talkingEdit = Boolean(preview.data && preview.data.versionId === version?.id && preview.data.edl.talking);
  const pickShot = (i: number) => {
    const n = i + 1;
    seek(partSpan(version?.timeline.shots.map((s) => s.d) ?? [], { from: n, to: n }).start + 0.01);
    if (pickFrom.current === null) {
      pickFrom.current = n;
      setPart({ from: n, to: n });
      return;
    }
    const a = pickFrom.current;
    pickFrom.current = null;
    setPart({ from: Math.min(a, n), to: Math.max(a, n) });
    setPicking(false);
    // On to the request (with a mouse: on a phone the keyboard would cover the timeline).
    if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
  };
  const startPicking = () => {
    pickFrom.current = null;
    setPart(null);
    setPicking(true);
  };
  useEffect(() => {
    if (!picking) return;
    // The button that started it is gone: the keyboard goes on from the first shot, and Escape stops picking.
    scrollerRef.current?.querySelector<HTMLButtonElement>("button[aria-pressed]")?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      pickFrom.current = null;
      setPicking(false);
      setPart(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [picking]);

  const revise = async (body: Record<string, unknown>) => {
    setError(null);
    setSending(true);
    try {
      await api(`/api/projects/${d.id}/revise`, { body: { ...body, versionId: version?.id } });
      await refresh();
      return true;
    } catch (e) {
      // Out of AI chat changes: a bigger plan has more, except on Pro (the message says when they come back).
      const chatOut = e instanceof ApiError && e.code === "chat_limit";
      setError({ message: e instanceof Error ? e.message : "Couldn't send that.", upgrade: e instanceof ApiError && (e.code === "quota" || (chatOut && me?.plan.id !== "pro")) });
      if (chatOut) api<Me>("/api/me").then(setMe).catch(() => undefined);
      if (isPaywallError(e)) openPaywall({ reason: e.code as PaywallReason, message: e.message });
      return false;
    } finally {
      setSending(false);
    }
  };

  /**
   * A hand edit from the chat, a quick fix or the format picker: shown in the preview straight away (derived in the
   * browser, as the server will derive it) and rendered as a free hand edit, after the one rendering now if there is.
   */
  const handEdit = (edit: ManualEdit) => {
    if (!version) return;
    setChain((c) => (c ? { ...c, edits: [...c.edits, edit] } : { from: version.id, edits: [edit], sent: false }));
  };
  const chainRef = useRef(chain);
  chainRef.current = chain;

  /**
   * What you type while an AI change renders waits here (in this page) and goes, in order, once it's done: each request
   * is read against the version that change makes. Stop clears it.
   */
  const [waiting, setWaiting] = useState<string[]>([]);
  /** A request in words: a hand edit when plain words settle it (free, at once), otherwise the AI. */
  const sendText = async (text: string): Promise<boolean> => {
    // Read against the edit as it is on screen, changes waiting to render included.
    const head = chained ?? (preview.data && preview.data.versionId === version?.id ? preview.data : null);
    if (part) {
      const p = part;
      if (REMOVE_PART.test(text.trim()) && head && !chained && head.edl.shots.length >= p.to) {
        if (head.edl.shots.length === p.to - p.from + 1) {
          setError({ message: "That's the whole video. Select fewer shots to remove." });
          return false;
        }
        handEdit({ ...replacePart(head.edl, p, [], null), summary: `Removed ${partLabel(p)}` });
        return true;
      }
      const ok = await revise({ instruction: text, part: p });
      if (ok) setPart(null);
      return ok;
    }
    const quick = head ? instantEdit(text, { options: head.options, edl: head.edl }) : null;
    if (quick) {
      const summary = quick.done.join(" · ");
      handEdit({ ...quick.edit, summary: summary.charAt(0).toUpperCase() + summary.slice(1) });
      return true;
    }
    return revise({ instruction: text });
  };
  const sendTextRef = useRef(sendText);
  sendTextRef.current = sendText;
  useEffect(() => {
    if (!waiting.length || active || sending || chain || !version) return;
    const [next, ...rest] = waiting;
    setWaiting(rest);
    void sendTextRef.current(next!).then((ok) => {
      // Refused (no changes left, say): the request goes back to the box, and the rest stay out of the way.
      if (!ok) {
        setInput(next!);
        setWaiting([]);
      }
    });
  }, [waiting, active, sending, chain, version]);
  const stopEdit = async () => {
    if (!d.job) return;
    setWaiting([]);
    try {
      await api(`/api/jobs/${d.job.id}/stop`, { method: "POST" });
    } catch (e) {
      setError({ message: e instanceof Error ? e.message : "Couldn't stop it." });
      throw e;
    }
  };
  useEffect(() => {
    // The change that was rendering is done (a new version) or stopped (the same one): the ones waiting go next.
    const c = chainRef.current;
    if (active || !c?.sent) return;
    const rest = c.edits.slice(1);
    setChain(rest.length && version ? { from: version.id, edits: rest, sent: false } : null);
  }, [active, version?.id]);
  useEffect(() => {
    // Send what waits, as one change where the edits allow it (each new track is its own render).
    const c = chain;
    if (!c || c.sent || active || sending || !version || c.from !== version.id) return;
    let edit = c.edits[0]!;
    let n = 1;
    for (const next of c.edits.slice(1)) {
      const both = composeEdits(edit, next);
      if (!both) break;
      edit = both;
      n++;
    }
    setChain({ from: c.from, edits: [edit, ...c.edits.slice(n)], sent: true });
    void revise({ edit }).then((ok) => {
      if (!ok) setChain(null);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- revise is recreated every render; the chain drives this
  }, [chain, active, sending, version?.id]);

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
  const frame = aspect === "16:9" ? "aspect-video w-full max-w-[880px]" : aspect === "1:1" ? "aspect-square h-full max-h-[60vh]" : "aspect-[9/16] h-full max-h-[62vh]";
  const total = live && liveEdl ? liveEdl.duration : (version?.timeline.duration ?? 0);
  const zoomAt = ZOOMS.indexOf(zoom);

  return (
    <div className="flex h-dvh flex-col bg-canvas">
      {/* Toolbar: where you are, which version, what state it is in, and the way out (download). */}
      <header className="relative z-20 flex min-h-14 flex-wrap items-center gap-x-2 gap-y-2 border-b border-edge bg-canvas/80 px-2.5 py-2 backdrop-blur-xl sm:px-4">
        <Link href="/app/projects" aria-label="Back to projects" title="Projects" className="flex size-10 shrink-0 items-center justify-center rounded-full text-fog transition hover:bg-black/[0.04] hover:text-snow">
          <IconChevronLeft className="size-5" />
        </Link>
        <h1 className="min-w-0 max-w-[44vw] truncate text-[15px] font-semibold tracking-[-0.01em] text-snow sm:max-w-[30vw]">{d.title}</h1>
        {version && <VersionMenu versions={d.versions} current={version} onPick={setSelected} shorts={shortsBatch} />}
        {active ? (
          <span role="status" className="font-label inline-flex h-7 items-center gap-1.5 rounded-full bg-night-4 px-2.5 text-[12px] font-semibold text-snow">
            <span className="size-1.5 animate-blink rounded-full bg-snow" /> Editing
          </span>
        ) : editing && draftApi.dirty ? (
          <span role="status" className="font-label inline-flex h-7 items-center gap-1.5 rounded-full bg-night-4 px-2.5 text-[12px] font-semibold text-snow">
            <span className="size-1.5 rounded-full bg-snow" /> Unsaved changes
          </span>
        ) : null}
        {version && (
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            {/* Phones show it only when a check found something, so the header stays two rows. */}
            {version.quality && !active && (
              <div className={cx(version.quality.checks.every((c) => c.status === "pass") && "max-sm:hidden")}>
                <QualityChip quality={version.quality} />
              </div>
            )}
            <Seg<Aspect> value={aspect} onChange={(a) => a !== aspect && !handBusy && handEdit({ aspect: a, summary: `Format ${a}` })} options={[{ value: "9:16", label: "9:16" }, { value: "1:1", label: "1:1" }, { value: "16:9", label: "16:9" }]} />
            {plan?.watermark && (
              <button type="button" onClick={() => openPaywall({ reason: "watermark" })} className="font-label hidden h-9 items-center rounded-full border border-edge-2 px-3.5 text-[13px] font-semibold text-snow transition hover:bg-volt-soft sm:inline-flex">
                Remove watermark
              </button>
            )}
            <a
              href={version.downloadUrl}
              onClick={() => setTimeout(() => setAskReview(true), 1200)}
              className="btn-glow font-label inline-flex h-9 items-center gap-1.5 rounded-full bg-volt px-4 text-[13.5px] font-semibold text-white transition active:scale-[0.98]"
            >
              <IconDownload className="size-4" /> Download
            </a>
          </div>
        )}
      </header>

      {/* minmax(0, …) columns: a long row of chips must scroll inside its panel, never widen the page. */}
      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_392px]">
        {/* Viewer + timeline (phones: scrolls on its own above the sheet) */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 p-2 max-lg:overflow-y-auto sm:gap-3 sm:p-3">
          {shortTakes.length > 1 && (
            <nav aria-label="Your Shorts" className="no-scrollbar -mb-1 flex shrink-0 gap-2 overflow-x-auto">
              {shortTakes.map((v, i) => {
                const on = version?.id === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelected(v.id)}
                    aria-current={on ? "true" : undefined}
                    className={cx(
                      "flex shrink-0 items-center gap-2.5 rounded-[14px] border p-1.5 pr-3 text-left transition",
                      on ? "border-snow bg-white shadow-[0_8px_20px_-12px_rgb(12_12_12/0.35)]" : "border-edge bg-surface hover:border-edge-2",
                    )}
                  >
                    {v.thumbUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={v.thumbUrl} alt="" className="h-11 w-[25px] rounded-md object-cover" />
                    ) : (
                      <span className="h-11 w-[25px] rounded-md bg-night-4" />
                    )}
                    <span className="min-w-0">
                      <span className="font-label block text-[12.5px] font-semibold text-snow">Short {i + 1}</span>
                      <span className="block max-w-[150px] truncate text-[12px] text-fog">{v.title || fmt(v.duration)}</span>
                    </span>
                  </button>
                );
              })}
            </nav>
          )}
          <div ref={stageRef} className="relative flex min-h-[200px] flex-1 flex-col overflow-hidden rounded-[22px] border border-edge bg-surface lg:min-h-[420px]">
            <div className="relative flex min-h-0 flex-1 items-center justify-center p-3 sm:p-6">
              <ReviewPrompt open={askReview && !active} projectId={d.id} onClose={() => setAskReview(false)} />
              {version ? (
                <div className={cx("relative overflow-hidden rounded-2xl border-4 border-white bg-night-4 shadow-[0_30px_70px_-30px_rgb(12_12_12/0.35)] ring-1 ring-black/5", frame)}>
                  {live && liveEdl && preview.data ? (
                    <PreviewPlayer
                      ref={videoRef}
                      data={preview.data}
                      edl={liveEdl}
                      muted={muted}
                      onClick={togglePlay}
                      onPlay={() => setPlaying(true)}
                      onPause={() => setPlaying(false)}
                      onTimeUpdate={setTime}
                      onUnsupported={(why) => {
                        console.warn(`[preview] off: ${why}`);
                        setNoPreview(why);
                      }}
                      cover={lastVideo}
                      className="size-full cursor-pointer"
                    />
                  ) : (
                    <video
                      ref={(el) => {
                        videoRef.current = el;
                        if (el) lastVideo.current = el;
                      }}
                      key={version.id}
                      src={version.videoUrl}
                      poster={version.thumbUrl ?? undefined}
                      playsInline
                      autoPlay={!liveEdl}
                      muted={muted}
                      onClick={togglePlay}
                      onPlay={() => setPlaying(true)}
                      onPause={() => setPlaying(false)}
                      onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
                      className="size-full cursor-pointer object-contain"
                    />
                  )}
                  {!playing && !active && (
                    <button type="button" onClick={togglePlay} aria-label="Play" className="absolute inset-0 m-auto flex size-16 items-center justify-center rounded-full bg-white/90 text-snow shadow-[0_14px_30px_-12px_rgb(12_12_12/0.35)] backdrop-blur-md transition hover:bg-white active:scale-95">
                      <IconPlay className="ml-0.5 size-7" fill="currentColor" />
                    </button>
                  )}
                  {active ? (
                    <div role="status" className="pointer-events-none absolute inset-x-3 top-3 flex items-center gap-2 rounded-xl bg-white/90 px-3 py-2 text-[12.5px] text-snow shadow-[0_8px_20px_-10px_rgb(12_12_12/0.25)] backdrop-blur">
                      <Spinner className="size-3 shrink-0" />{" "}
                      {/* Short: the player can be narrow (a 9:16 video in the middle column). */}
                      {live
                        ? `Live preview · ${etaShort(jobStatus) ?? "rendering"}`
                        : draftApi.saving
                          ? "Saving your changes…"
                          : `${runningLabel(jobStatus) ?? "Making your change"}${etaShort(jobStatus) ? ` · ${etaShort(jobStatus)}` : "…"}`}
                    </div>
                  ) : (
                    editing &&
                    draftApi.unrendered &&
                    !live && (
                      <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center gap-2 rounded-xl bg-white/90 px-3 py-2 text-[12.5px] text-snow shadow-[0_8px_20px_-10px_rgb(12_12_12/0.25)] backdrop-blur">
                        <span className="size-1.5 rounded-full bg-snow" /> {!previewable ? "This look shows once it renders. This is the last render." : showRender ? "This is the last render." : "Loading the live preview…"}
                      </div>
                    )
                  )}
                  {liveEdl && preview.data && !noPreview && previewable && (
                    <div className="absolute bottom-3 right-3 flex rounded-full bg-white/90 p-0.5 text-[12px] shadow-[0_8px_20px_-10px_rgb(12_12_12/0.3)] backdrop-blur" role="group" aria-label="What the player shows">
                      {(
                        [
                          [false, "Live preview"],
                          [true, "Last render"],
                        ] as const
                      ).map(([v, label]) => (
                        <button
                          key={label}
                          type="button"
                          aria-pressed={showRender === v}
                          onClick={() => setShowRender(v)}
                          className={cx("font-label h-7 rounded-full px-2.5 font-semibold transition", showRender === v ? "bg-snow text-white" : "text-fog hover:text-snow")}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                  {noPreview && editing && draftApi.unrendered && (
                    <p className="font-label absolute inset-x-3 bottom-3 rounded-2xl bg-white/90 px-3 py-2 text-center text-[12px] font-semibold text-snow shadow-[0_8px_20px_-10px_rgb(12_12_12/0.3)] backdrop-blur">
                      This device plays the saved video: save to see your changes.
                    </p>
                  )}
                </div>
              ) : active && d.job ? (
                <EditStatus status={jobStatus} variant="full" onStop={stopEdit} />
              ) : d.status === "draft" ? (
                <div className="max-w-sm text-center text-snow">
                  <p className="text-[24px] font-bold tracking-[-0.02em]">This upload didn&apos;t finish</p>
                  <p className="mt-2 text-[15px] text-fog">Start a new video and add your clips again.</p>
                  <Link href="/app" className="btn-glow font-label mt-6 inline-flex h-11 items-center rounded-full bg-volt px-5 text-[14.5px] font-semibold text-white">
                    New video
                  </Link>
                </div>
              ) : (
                <EditFailed message={d.error} onRetry={retry} busy={sending} canRetry={Boolean(d.options)} />
              )}
            </div>

            {/* Transport: the player's own controls, so the picture stays clean. */}
            {version && (
              <div className="flex items-center gap-2 border-t border-edge bg-white/70 px-3 py-2 text-snow backdrop-blur sm:gap-3 sm:px-4">
                <button type="button" onClick={togglePlay} aria-label={playing ? "Pause" : "Play"} title={playing ? "Pause (space)" : "Play (space)"} className="btn-primary flex size-10 shrink-0 items-center justify-center rounded-full transition active:scale-95">
                  {playing ? <IconPause className="size-4" fill="currentColor" /> : <IconPlay className="ml-0.5 size-4" fill="currentColor" />}
                </button>
                <span className="shrink-0 font-mono text-[12.5px] tabular-nums text-snow">
                  {fmt(Math.min(time, total))} <span className="text-faint">/ {fmt(total)}</span>
                </span>
                <input
                  type="range"
                  aria-label="Seek"
                  min={0}
                  max={total || 1}
                  step={0.01}
                  value={Math.min(time, total)}
                  onChange={(e) => seek(Number(e.target.value))}
                  className="scrub min-w-0 flex-1"
                  style={{ "--p": `${total ? (Math.min(time, total) / total) * 100 : 0}%` } as CSSProperties}
                />
                <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Turn sound on" : "Mute"} aria-pressed={!muted} className={cx("flex size-10 shrink-0 items-center justify-center rounded-full transition hover:bg-night-4", muted ? "text-faint" : "text-snow")}>
                  {muted ? <IconMute className="size-[18px]" /> : <IconVolume className="size-[18px]" />}
                </button>
                <button type="button" onClick={() => void stageRef.current?.requestFullscreen?.().catch(() => undefined)} aria-label="Full screen" className="hidden size-10 shrink-0 items-center justify-center rounded-full text-faint transition hover:bg-night-4 hover:text-snow sm:flex">
                  <IconExpand className="size-[18px]" />
                </button>
              </div>
            )}
          </div>

          {version && (
            <section aria-label="Timeline" className={cx("shrink-0 rounded-[22px] border border-edge bg-night-2 p-3 sm:px-4", sheet === "open" && panel !== "edit" && "max-lg:hidden")}>
              <div className="mb-1.5 flex items-center justify-between gap-2 sm:gap-3">
                <p className={cx("font-label min-w-0 truncate text-[12.5px]", picking ? "font-semibold text-volt" : "text-fog")} aria-live="polite">
                  {editing && draftApi.draft
                    ? `${count(draftApi.draft.shots.length, "shot")} · ${draftApi.draft.graphics.length} text · drag to reorder`
                    : picking
                      ? part
                        ? "Now tap the last shot"
                        : "Tap the first shot"
                      : part && panel === "chat"
                        ? <>{capital(partLabel(part))} selected<span className="max-sm:hidden">: ask for a change in the chat</span></>
                        : `${count((shownTimeline ?? version.timeline).shots.length, "shot")} · ${(shownTimeline ?? version.timeline).graphics.length} text${(shownTimeline ?? version.timeline).music ? " · music" : ""}`}
                </p>
                <div className="flex shrink-0 items-center gap-1">
                {!editing && panel === "chat" && (picking || part ? (
                  <button
                    type="button"
                    onClick={() => {
                      pickFrom.current = null;
                      setPicking(false);
                      setPart(null);
                    }}
                    className="font-label h-8 rounded-full px-3 text-[12.5px] font-semibold text-fog transition hover:bg-night-3 hover:text-snow"
                  >
                    {picking ? "Cancel" : "Clear"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startPicking}
                    disabled={!canPick}
                    className="font-label flex h-8 items-center gap-1.5 rounded-full border border-edge bg-white px-3 text-[12.5px] font-semibold text-snow transition hover:border-edge-2 disabled:opacity-40"
                  >
                    <IconCrop className="size-3.5" />
                    Select a part
                  </button>
                ))}
                <div className="flex items-center gap-0.5" role="group" aria-label="Timeline zoom">
                  <button type="button" onClick={() => setZoom(ZOOMS[zoomAt - 1]!)} disabled={zoomAt <= 0} aria-label="Zoom out" className="flex size-8 items-center justify-center rounded-full text-fog transition hover:bg-night-3 hover:text-snow disabled:opacity-35">
                    <IconMinus className="size-4" />
                  </button>
                  <span className="font-label w-11 text-center text-[12px] tabular-nums text-fog">{Math.round(zoom * 100)}%</span>
                  <button type="button" onClick={() => setZoom(ZOOMS[zoomAt + 1]!)} disabled={zoomAt >= ZOOMS.length - 1} aria-label="Zoom in" className="flex size-8 items-center justify-center rounded-full text-fog transition hover:bg-night-3 hover:text-snow disabled:opacity-35">
                    <IconPlus className="size-4" />
                  </button>
                </div>
                </div>
              </div>
              <div className="flex gap-2">
                <TrackLabels music={!editing && Boolean((shownTimeline ?? version.timeline).music)} />
                <div ref={scrollerRef} className="scroll-thin min-w-0 flex-1 overflow-x-auto overflow-y-hidden">
                  <div className="p-1" style={{ width: `${zoom * 100}%` }}>
                    {editing ? (
                      <TimelineEditor api={draftApi} selected={selShot} onSelect={setSelShot} selectedGraphic={selGfx} onSelectGraphic={setSelGfx} time={time} onSeek={seek} />
                    ) : (
                      <TimelineView tl={shownTimeline ?? version.timeline} time={time} onSeek={seek} part={panel === "chat" ? part : null} onPick={picking ? pickShot : undefined} />
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Chat and hand edits. Phones: a sheet under the preview, folded to its tabs and the chat box, or open. */}
        <aside
          className={cx(
            "flex min-w-0 shrink-0 flex-col border-edge bg-night-2 max-lg:rounded-t-[22px] max-lg:border-t max-lg:pb-[env(safe-area-inset-bottom)] max-lg:shadow-[0_-18px_40px_-28px_rgb(12_12_12/0.35)] lg:min-h-0 lg:border-l",
            sheet === "open" && (panel === "edit" ? "max-lg:h-[44dvh]" : "max-lg:h-[54dvh]"),
          )}
        >
          {/* The sheet's handle: tap it, or swipe it up or down. */}
          <button
            type="button"
            aria-expanded={sheet === "open"}
            aria-label={sheet === "open" ? "Fold the panel down" : "Open the panel"}
            onPointerDown={(e) => {
              swipe.current = { y: e.clientY, swiped: false };
              try {
                e.currentTarget.setPointerCapture(e.pointerId); // the moves keep coming here even off the handle
              } catch {
                /* the pointer is already gone: a tap */
              }
            }}
            onPointerMove={(e) => {
              // Decided while the finger moves, so a browser that cancels the pointer mid-swipe still counts it.
              const dy = e.clientY - swipe.current.y;
              if (!(Math.abs(dy) > 24)) return;
              swipe.current = { y: Number.NaN, swiped: true };
              setSheet(dy < 0 ? "open" : "peek");
            }}
            onPointerUp={() => {
              swipe.current.y = Number.NaN;
            }}
            onPointerCancel={() => {
              swipe.current.y = Number.NaN;
            }}
            onClick={(e) => {
              // A swipe's own click is skipped; a tap, Enter or Space toggles.
              if (e.detail !== 0 && swipe.current.swiped) {
                swipe.current.swiped = false;
                return;
              }
              setSheet((s) => (s === "open" ? "peek" : "open"));
            }}
            className="flex h-7 w-full shrink-0 touch-none items-center justify-center lg:hidden"
          >
            <span aria-hidden className="h-1 w-10 rounded-full bg-edge-2" />
          </button>
          <div className="flex items-center gap-2 border-b border-edge px-3 pb-2.5 lg:pt-2.5">
            <div role="tablist" aria-label="Editor panel" className="flex rounded-full border border-edge bg-night-3 p-0.5">
              {(
                [
                  ["chat", "Chat", IconChat],
                  ["style", "Style", IconPalette],
                  ["edit", "Edit", IconSliders],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={panel === id}
                  onClick={() => {
                    if (panel === id && sheet === "open") setSheet("peek");
                    else {
                      setPanel(id);
                      setSheet("open");
                    }
                  }}
                  onPointerEnter={PREFETCH[id]}
                  onFocus={PREFETCH[id]}
                  className={cx("font-label inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-semibold transition", panel === id ? "bg-white text-ink shadow-[0_4px_14px_rgb(0_0_0/0.35)]" : "text-fog hover:text-snow")}
                >
                  <Icon className="size-4" /> {label}
                </button>
              ))}
            </div>
            <p className="font-label hidden min-w-0 truncate text-[12px] text-faint xl:block">
              {panel === "edit"
                ? "By hand · free"
                : version
                  ? [freeLeft === null ? "" : freeLeft > 0 ? `${freeLeft} free AI change${freeLeft === 1 ? "" : "s"} left` : "AI changes use 1 video each", chatHint].filter(Boolean).join(" · ")
                  : ""}
            </p>
          </div>

          {panel === "edit" ? (
            version ? (
              <div className={cx("flex min-h-0 flex-1 flex-col", sheet === "peek" && "max-lg:hidden")}>
                {error && (
                  <p role="alert" className="mx-3 mt-3 rounded-xl bg-danger/10 px-3 py-2 text-[13px] text-danger">
                    {error.message}
                  </p>
                )}
                <EditPanel
                  api={draftApi}
                  selected={selShot}
                  onSelect={setSelShot}
                  selectedGraphic={selGfx}
                  onSelectGraphic={setSelGfx}
                  time={time}
                  busy={active || sending}
                  liveTime={live}
                  onRender={async () => {
                    const e = draftApi.toEdit();
                    if (!e || !version) return;
                    // The draft stays editable while the save renders.
                    savingFrom.current = version.id;
                    draftApi.markSaving();
                    if (!(await revise({ edit: e.edit }))) draftApi.saveFailed();
                  }}
                />
              </div>
            ) : (
              <p className="m-4 rounded-2xl border border-edge bg-night-3 p-4 text-[14px] leading-relaxed text-fog">Your first edit is on its way. When it&apos;s ready you can trim shots, fix captions, add text and change the audio here.</p>
            )
          ) : panel === "style" ? (
            version ? (
              <div className={cx("flex min-h-0 flex-1 flex-col", sheet === "peek" && "max-lg:hidden")}>
                {error && (
                  <p role="alert" className="mx-3 mt-3 rounded-xl bg-danger/10 px-3 py-2 text-[13px] text-danger">
                    {error.message}
                  </p>
                )}
                <StylePanel
                  key={version.id}
                  options={version.options as EditOptions}
                  busy={disabled}
                  freeLeft={freeLeft}
                  onApply={async (settings) => {
                    const ok = await revise({ settings });
                    // The change's status shows in the chat.
                    if (ok) setPanel("chat");
                    return ok;
                  }}
                />
              </div>
            ) : (
              <p className="m-4 rounded-2xl border border-edge bg-night-3 p-4 text-[14px] leading-relaxed text-fog">Your first edit is on its way. When it&apos;s ready you can change its look and style here.</p>
            )
          ) : (
            <>
              <div ref={chatRef} className={cx("scroll-thin flex-1 space-y-3 overflow-y-auto p-4", sheet === "peek" && "max-lg:hidden")}>
                {d.messages.map((m, i) => (
                  <div key={m.id} className={m.role === "user" ? "ml-10 flex justify-end" : "mr-8 flex items-end gap-2"}>
                    {m.role === "assistant" &&
                      // The friend sits by the last reply of a run, like a chat avatar.
                      (d.messages[i + 1]?.role === "assistant" ? <span aria-hidden className="w-7 shrink-0" /> : <Kivo character={voice} size={28} nap={false} tap={false} still className="mb-0.5 shrink-0" />)}
                    <div className={cx("min-w-0 whitespace-pre-line rounded-[18px] px-3.5 py-2.5 text-[14px] leading-relaxed", m.role === "user" ? "rounded-br-md bg-deep text-white" : "rounded-bl-md border border-edge bg-night-3 text-snow")}>
                      {m.text}
                      {m.role === "assistant" && m.versionId && m.versionId !== version?.id && d.versions.some((v) => v.id === m.versionId) && (
                        <button className="font-label mt-1.5 block text-[12.5px] font-semibold text-snow underline underline-offset-2" onClick={() => setSelected(m.versionId)}>
                          Show this version
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {active && d.job && <EditStatus status={jobStatus} variant="card" onStop={stopEdit} />}
                {waiting.map((w, i) => (
                  <div key={`wait-${i}-${w}`} className="ml-10 flex justify-end">
                    <div className="rounded-[18px] rounded-br-md bg-deep/75 px-3.5 py-2.5 text-[14px] leading-relaxed text-white">
                      {w}
                      <span className="font-label mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] text-white/65">
                        Sends when the change on screen is done (keep this page open)
                        <button type="button" onClick={() => setWaiting((q) => q.filter((_, k) => k !== i))} className="font-semibold underline underline-offset-2 hover:text-white">
                          Remove
                        </button>
                      </span>
                    </div>
                  </div>
                ))}
                {/* Changes made while one renders: already in the preview, rendered next. */}
                {chain && active && chain.edits.slice(chain.sent ? 1 : 0).map((e, i) => (
                  <div key={`next-${i}`} className="ml-10 flex justify-end">
                    <div className="rounded-[18px] rounded-br-md bg-deep/75 px-3.5 py-2.5 text-[14px] leading-relaxed text-white">
                      ✎ {e.summary ?? "Edit"}
                      <span className="font-label mt-0.5 block text-[11.5px] text-white/65">In the preview · renders next</span>
                    </div>
                  </div>
                ))}
                {version && !active && d.messages.length <= 3 && (
                  <div className="pt-2">
                    <p className="font-label mb-2 text-[12px] font-medium text-faint">Try asking</p>
                    <div className="flex flex-wrap gap-1.5">
                      {SUGGESTIONS.map((s) => (
                        <button key={s} type="button" onClick={() => setInput(s)} className="font-label rounded-full border border-edge px-3 py-1.5 text-[12.5px] text-fog transition hover:border-edge-2 hover:bg-surface hover:text-snow">
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className={cx("space-y-2.5 border-t border-edge p-3", sheet === "peek" && "max-lg:border-t-0 max-lg:pt-1")}>
                <div className={cx("no-scrollbar flex gap-1.5 overflow-x-auto", sheet === "peek" && !part && "max-lg:hidden")}>
                  {part && PART_FIXES.filter((f) => !(f.footage && talkingEdit)).map((f) => (
                    <button
                      key={f.label}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        setSheet("open");
                        void sendText(f.text);
                      }}
                      className="font-label h-8 shrink-0 rounded-full border border-volt/25 bg-white px-3 text-[12.5px] font-medium text-snow transition hover:border-volt/50 disabled:opacity-40"
                    >
                      {f.label}
                    </button>
                  ))}
                  {!part && FIXES.filter((f) => !f.when || f.when(vOptions)).map((f) => (
                    <button
                      key={f.fix}
                      type="button"
                      disabled={f.edit ? handBusy : disabled}
                      onClick={() => (f.edit ? handEdit(f.edit) : revise({ fix: f.fix }))}
                      className="font-label h-8 shrink-0 rounded-full border border-edge bg-white px-3 text-[12.5px] font-medium text-fog transition hover:border-edge-2 hover:text-snow disabled:opacity-40"
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                {part && partAt && (
                  <div className="flex items-center gap-2 rounded-full border border-volt/25 bg-volt/[0.07] py-1 pl-3 pr-1">
                    <IconCrop className="size-3.5 shrink-0 text-volt" />
                    <p className="font-label min-w-0 truncate text-[12.5px] text-snow">
                      <span className="font-semibold">{capital(partLabel(part))}</span>
                      <span className="text-fog">
                        {" "}
                        · {fmt(partAt.start)}–{fmt(partAt.end)} · only this part changes
                      </span>
                    </p>
                    <button type="button" onClick={() => setPart(null)} aria-label="Clear the selected part" className="ml-auto flex size-7 shrink-0 items-center justify-center rounded-full text-fog transition hover:bg-black/[0.06] hover:text-snow">
                      <IconX className="size-3.5" />
                    </button>
                  </div>
                )}
                {error && (
                  <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-[13px] text-danger">
                    {error.message}{" "}
                    {error.upgrade && (
                      <Link href="/app/billing" className="font-semibold text-snow underline">
                        Upgrade
                      </Link>
                    )}
                  </p>
                )}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const text = input.trim();
                    if (!text || !version) return;
                    setSheet("open");
                    // An AI change is rendering: everything waits for it (it makes a new version to read against).
                    if (active && !chain?.sent) {
                      setWaiting((w) => [...w, text]);
                      setInput("");
                      return;
                    }
                    // A hand edit is rendering: plain-words changes join it; ones that need the AI wait.
                    const head = chained ?? (preview.data && preview.data.versionId === version.id ? preview.data : null);
                    if (active && !(head && instantEdit(text, { options: head.options, edl: head.edl }))) {
                      setWaiting((w) => [...w, text]);
                      setInput("");
                      return;
                    }
                    if (await sendText(text)) setInput("");
                  }}
                  className="hairline flex items-end gap-1.5 rounded-[16px] p-1.5 transition focus-within:shadow-[0_0_0_4px_rgb(12_12_12/0.05)]"
                >
                  <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      const form = e.currentTarget.form;
                      enterToSubmit(() => form?.requestSubmit())(e);
                    }}
                    rows={1}
                    maxLength={500}
                    disabled={!version}
                    aria-label="Tell KivoEdit what to change"
                    placeholder={!version ? "Your first edit is on its way…" : chatLeft === 0 ? "No AI chat changes left: try a quick fix or the timeline" : part ? `What should change in ${partLabel(part)}?` : "Tell KivoEdit what to change…"}
                    className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-2.5 py-2 text-[16px] text-snow outline-none placeholder:text-faint sm:text-[14.5px]"
                  />
                  <MicButton
                    onText={(t, final) => {
                      if (voiceBase.current === null) voiceBase.current = input.trim();
                      setInput([voiceBase.current, t].filter(Boolean).join(" "));
                      if (final) voiceBase.current = null;
                    }}
                  />
                  <button type="submit" disabled={sending || !version || !input.trim()} className="flex size-10 shrink-0 items-center justify-center rounded-full btn-glow text-white transition active:scale-95 disabled:bg-night-4 disabled:text-faint disabled:shadow-none" aria-label="Send">
                    {sending ? <Spinner className="size-3.5" /> : <IconArrowUp className="size-4" />}
                  </button>
                </form>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

/** Every render of this video, newest first. Lives in the toolbar so the timeline keeps its room. */
/** A batch of Shorts numbers its takes "Short 1…N" (oldest first); later chat edits keep their version number. */
function shortNumber(versions: Version[], v: Version): number | null {
  const takes = versions.filter((x) => x.kind === "generate" || x.kind === "variation").sort((a, b) => a.number - b.number);
  const i = takes.findIndex((x) => x.id === v.id);
  return i >= 0 ? i + 1 : null;
}

function VersionMenu({ versions, current, onPick, shorts = false }: { versions: Version[]; current: Version; onPick: (id: string) => void; shorts?: boolean }) {
  const name = (v: Version) => {
    const n = shorts ? shortNumber(versions, v) : null;
    return n ? `Short ${n}` : `v${v.number}`;
  };
  if (versions.length < 2) {
    return <span className="font-label inline-flex h-7 items-center rounded-full bg-night-3 px-2.5 text-[12px] font-semibold text-fog">{name(current)}</span>;
  }
  return (
    <Popover
      side="bottom"
      className="w-[min(300px,calc(100vw-2rem))] p-1.5!"
      trigger={(open) => (
        <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={`${name(current)} of ${versions.length}. Choose a version`} className="font-label inline-flex h-8 items-center gap-1 rounded-full border border-edge bg-night-3 pl-3 pr-2 text-[12.5px] font-semibold text-snow transition hover:border-edge-2">
          {name(current)}
          <IconChevronDown className={cx("size-3.5 text-fog transition", open && "rotate-180")} />
        </button>
      )}
    >
      {(close) => (
        <ul role="listbox" aria-label="Versions" className="scroll-thin max-h-[60vh] space-y-0.5 overflow-y-auto">
          {versions.map((v) => (
            <li key={v.id}>
              <button
                type="button"
                role="option"
                aria-selected={v.id === current.id}
                onClick={() => {
                  onPick(v.id);
                  close();
                }}
                className={cx("flex w-full items-center gap-3 rounded-xl p-2 text-left transition", v.id === current.id ? "bg-volt-soft" : "hover:bg-night-3")}
              >
                {v.thumbUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={v.thumbUrl} alt="" className="h-12 w-[34px] shrink-0 rounded-md object-cover" />
                ) : (
                  <span className="h-12 w-[34px] shrink-0 rounded-md bg-night-4" />
                )}
                <span className="min-w-0 flex-1">
                  <span className={cx("font-label block text-[13.5px] font-semibold", v.id === current.id ? "text-snow" : "text-fog")}>
                    {name(v).startsWith("Short") ? name(v) : `Version ${v.number}`} · {fmt(v.duration)}
                  </span>
                  <span className="block truncate text-[12.5px] text-fog" title={v.instruction ?? v.title ?? undefined}>
                    {v.instruction ?? (shorts && v.title ? v.title : (KIND[v.kind] ?? v.kind))}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Popover>
  );
}

/** Names for the timeline rows, kept outside the scroll area so they stay put while the tracks zoom. */
function TrackLabels({ music }: { music: boolean }) {
  const row = "font-label flex items-center gap-1.5 text-[11.5px] font-medium text-faint";
  return (
    <div aria-hidden className="hidden w-[60px] shrink-0 pt-1 sm:block">
      <div style={{ height: TRACK.ruler }} />
      <div className={row} style={{ height: TRACK.video }}>
        <IconFilm className="size-3.5" /> Video
      </div>
      <div className={row} style={{ height: TRACK.text, marginTop: TRACK.gap }}>
        <IconType className="size-3.5" /> Text
      </div>
      {music && (
        <div className={row} style={{ height: TRACK.music, marginTop: TRACK.gap }}>
          <IconMusic className="size-3.5" /> Music
        </div>
      )}
    </div>
  );
}

/**
 * The timeline of an edit the preview plays before its render lands (a chat change, an AI plan), worked out the way the
 * server sums up a version (lib/projects.ts, timelineOf). A shot keeps its thumbnail only while the version had the same
 * footage in that place.
 */
function liveTimeline(edl: EDL, base: Timeline, was: EDL["shots"] | undefined): Timeline {
  // The strip's thumbnails stay while the cut is the version's own: shot by shot from the version's data, or by clip
  // and length while that data is still loading.
  const sameCut = was
    ? was.length === edl.shots.length && edl.shots.every((s, i) => s.assetId === was[i]!.assetId && Math.abs(s.in - was[i]!.in) < 0.05)
    : base.shots.length === edl.shots.length && edl.shots.every((s, i) => s.assetId === base.shots[i]!.clip && Math.abs(shotDuration(s) - base.shots[i]!.d) < 0.05);
  return {
    duration: edl.duration,
    shots: edl.shots.map((s) => ({ d: Math.round(shotDuration(s) * 100) / 100, clip: s.assetId, effect: s.effect, transition: s.transitionIn, speech: s.keepAudio })),
    graphics: (edl.graphics ?? []).map((g) => ({ type: g.type, start: g.start, end: g.end, text: g.text || g.value || "" })),
    music: edl.music?.trackId ?? null,
    captions: { enabled: edl.captions.enabled, style: edl.captions.style },
    strip: sameCut ? base.strip : null,
  };
}

/**
 * The timeline of the version on screen (or of a change while it renders): click to seek. A part picked for the chat
 * is outlined and the rest dimmed; while picking, each shot is a button that picks it.
 */
function TimelineView({ tl, time, onSeek, part, onPick }: { tl: Timeline; time: number; onSeek: (t: number) => void; part?: Part | null; onPick?: (i: number) => void }) {
  const D = tl.duration || 1;
  const H = TRACK.video;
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
  const ticks = Array.from({ length: Math.floor(D) + 1 }, (_, i) => i).filter((t) => D < 40 || t % 5 === 0);
  const fw = tl.strip ? (H * tl.strip.w) / tl.strip.h : 0;
  const span = part && part.to <= shots.length ? partSpan(shots.map((s) => s.d), part) : null;
  const outside = (i: number) => Boolean(span && part && (i + 1 < part.from || i + 1 > part.to));
  return (
    <div className={cx("relative select-none", !onPick && "cursor-pointer")} onClick={onPick ? undefined : seek}>
      <div className="relative" style={{ height: TRACK.ruler }} aria-hidden>
        {ticks.map((t) => (
          <span key={t} className="absolute top-0 h-full border-l border-edge-2/70" style={{ left: `${(t / D) * 100}%` }}>
            {(t % 5 === 0 || D < 12) && <span className="absolute left-1 top-0 font-mono text-[9px] leading-none text-faint">{t}s</span>}
          </span>
        ))}
      </div>
      <div className="relative overflow-hidden rounded-lg bg-night-4" style={{ height: H }}>
        {shots.map((s, i) => (
          <div
            key={i}
            className={cx("absolute inset-y-0 overflow-hidden border-r-2 border-white transition-opacity", outside(i) && "opacity-40")}
            style={{ left: `${(s.start / D) * 100}%`, width: `${(s.d / D) * 100}%`, background: CLIP_COLORS[clips.indexOf(s.clip) % CLIP_COLORS.length] }}
            title={`Shot ${i + 1} · ${s.d.toFixed(1)}s${s.effect !== "none" ? ` · ${s.effect.replace("_", " ")}` : ""}${s.transition !== "cut" ? ` · ${s.transition}` : ""}`}
          >
            {tl.strip && i < tl.strip.count && (
              <span aria-hidden className="absolute inset-y-0 left-0" style={{ width: fw, backgroundImage: `url(${tl.strip.url})`, backgroundSize: `${fw * tl.strip.count}px ${H}px`, backgroundPosition: `-${fw * i}px 0`, backgroundRepeat: "no-repeat" }} />
            )}
            <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
            <span className="absolute bottom-1 left-1.5 font-mono text-[10px] font-semibold text-white/90">{i + 1}</span>
            {s.transition !== "cut" && <span className="absolute inset-y-0 left-0 w-[3px] bg-white" />}
            {s.effect !== "none" && <span className="absolute right-1 top-1 size-1.5 rounded-full bg-white/80" />}
            {s.speech && <span className="absolute right-1.5 bottom-1 text-[9px] font-semibold uppercase tracking-wide text-white/85">voice</span>}
          </div>
        ))}
        {span && <div aria-hidden className="pointer-events-none absolute inset-y-0 rounded-lg ring-[3px] ring-inset ring-volt" style={{ left: `${(span.start / D) * 100}%`, width: `${((span.end - span.start) / D) * 100}%` }} />}
        {onPick &&
          shots.map((s, i) => (
            <button
              key={`pick-${i}`}
              type="button"
              onClick={() => onPick(i)}
              aria-label={`Shot ${i + 1}, ${s.d.toFixed(1)} seconds`}
              aria-pressed={Boolean(part && i + 1 >= part.from && i + 1 <= part.to)}
              className="absolute inset-y-0 rounded-md outline-none transition hover:bg-white/25 focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-volt"
              style={{ left: `${(s.start / D) * 100}%`, width: `${(s.d / D) * 100}%` }}
            />
          ))}
      </div>
      <div className="relative" style={{ height: TRACK.text, marginTop: TRACK.gap }}>
        {tl.graphics
          .filter((g) => g.type !== "progress")
          .map((g, i) => (
            <div
              key={i}
              className="absolute inset-y-0 flex items-center gap-1 overflow-hidden rounded-md border border-edge-2 bg-white px-1.5 text-[10.5px] font-medium text-snow"
              style={{ left: `${(g.start / D) * 100}%`, width: `${Math.max(2, ((g.end - g.start) / D) * 100)}%` }}
              title={`${GFX_LABEL[g.type] ?? g.type}: ${g.text}`}
            >
              <IconSpark className="size-2.5 shrink-0" />
              <span className="truncate">{g.text || GFX_LABEL[g.type] || g.type}</span>
            </div>
          ))}
      </div>
      {tl.music && (
        <div
          className="rounded-md bg-[repeating-linear-gradient(90deg,rgb(61_82_104/0.42)_0_2px,transparent_2px_5px)] [mask-image:linear-gradient(transparent,black_30%,black_70%,transparent)]"
          style={{ height: TRACK.music, marginTop: TRACK.gap }}
          title={`Music: ${tl.music}`}
        />
      )}
      <div aria-hidden className="pointer-events-none absolute -top-0.5 bottom-0 w-0.5 -translate-x-1/2 rounded-full bg-snow" style={{ left: `${Math.min(100, (time / D) * 100)}%` }}>
        <span className="absolute -left-[3px] -top-0.5 size-2 rounded-full bg-snow" />
      </div>
    </div>
  );
}
