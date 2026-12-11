"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { footageRate, shotDuration, type CaptionPosition, type CaptionStyleId, type Effect, type GraphicType, type ManualEdit, type Transition } from "@/engine/types";
import { followShots } from "@/engine/timeline";
import { api } from "@/lib/client-api";
import type { EditableTimeline } from "@/lib/projects";
import { emptyHistory, record, redo as redoStep, undo as undoStep, type History } from "./history";

/**
 * The timeline editor's working copy of one version. Every change is local (the live preview plays it at once) until
 * "Save", which sends only what changed as a hand edit (rendered exactly as arranged, no AI, free). Editing goes on
 * while a save renders: when the new version arrives, a draft changed since the save keeps those changes on top of it.
 * Every change can be undone and redone (edit/history.ts), Discard included; the history lasts until another version
 * is opened (a version this draft's own save made keeps it).
 */
export type TL = EditableTimeline;
export type DraftShot = TL["shots"][number] & { key: string; thumb: number | null };
export type DraftGraphic = TL["graphics"][number] & { key: string };
export interface WordFix {
  assetId: string;
  src: number;
  text: string;
}
export interface Draft {
  shots: DraftShot[];
  graphics: DraftGraphic[];
  captions: { enabled: boolean; style: CaptionStyleId; position: CaptionPosition; size: number };
  fixes: Record<string, WordFix>;
  music: { enabled: boolean; volume: number };
  originalAudioVolume: number;
  sfx: boolean;
  finish: { broll: boolean; emojis: boolean; zooms: boolean };
}

let seq = 0;
const newKey = () => `k${Date.now().toString(36)}${(++seq).toString(36)}`;
export const wordKey = (assetId: string, src: number) => `${assetId}@${Math.round(src * 100)}`;
/** A shot's time on screen (speed ramps included). */
export const shotLen = (s: { in: number; out: number; speed: number; velocity?: boolean }) => shotDuration(s);
const r3 = (n: number) => Math.round(n * 1000) / 1000;

function fromTimeline(tl: TL): Draft {
  return {
    shots: tl.shots.map((s, i) => ({ ...s, key: newKey(), thumb: tl.strip && i < tl.strip.count ? i : null })),
    graphics: tl.graphics.map((g) => ({ ...g, key: newKey() })),
    captions: { ...tl.captions, style: tl.captions.style as CaptionStyleId, position: tl.captions.position as CaptionPosition },
    fixes: {},
    music: { enabled: Boolean(tl.music), volume: tl.music?.volume ?? 0.8 },
    originalAudioVolume: tl.originalAudioVolume,
    sfx: tl.sfx,
    finish: { broll: tl.finish.broll, emojis: tl.finish.emojis, zooms: tl.finish.zooms },
  };
}

/** A draft carried onto a new version: each shot shows the new version's thumbnail for the same footage. */
function withThumbs(d: Draft, tl: TL): Draft {
  const at = (s: DraftShot) => tl.shots.findIndex((x) => x.assetId === s.assetId && x.in === s.in && x.out === s.out);
  return { ...d, shots: d.shots.map((s) => ({ ...s, thumb: tl.strip && at(s) >= 0 && at(s) < tl.strip.count ? at(s) : null })) };
}

/** Comparable form of a draft (no UI keys). */
const shape = (d: Draft) =>
  JSON.stringify({
    shots: d.shots.map(({ key: _k, thumb: _t, ...s }) => s),
    graphics: d.graphics.map(({ key: _k, ...g }) => g),
    captions: d.captions,
    fixes: d.fixes,
    music: d.music,
    originalAudioVolume: d.originalAudioVolume,
    sfx: d.sfx,
    finish: d.finish,
  });

export function useDraft(versionId: string | null) {
  const [tl, setTl] = useState<TL | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const base = useRef<{ draft: Draft; shape: string } | null>(null);
  const log = useRef<string[]>([]);
  /** The draft as it was sent by "Save", while that save renders (null otherwise). */
  const [saving, setSaving] = useState<string | null>(null);
  const savingRef = useRef<string | null>(null);
  // The latest draft and timeline, for changes made faster than renders (a drag) and for the history.
  const draftRef = useRef<Draft | null>(null);
  const tlRef = useRef<TL | null>(null);
  /** Undo and redo: each step is the draft, its change log and the timeline it was made on, before a change. */
  const hist = useRef<History<{ draft: Draft; log: string[]; tl: TL | null }>>(emptyHistory());
  const [, setSteps] = useState(0);
  const put = useCallback((next: Draft | null) => {
    draftRef.current = next;
    setDraft(next);
  }, []);
  const snapshot = () => ({ draft: draftRef.current!, log: [...log.current], tl: tlRef.current });

  const load = useCallback(async () => {
    if (!versionId) return;
    setLoading(true);
    setError(null);
    try {
      const t = await api<TL>(`/api/versions/${versionId}/timeline`);
      const fresh = fromTimeline(t);
      const sent = savingRef.current;
      base.current = { draft: fresh, shape: shape(fresh) };
      tlRef.current = t;
      setTl(t);
      // The version a save made: adopt it, unless the draft changed after the save (those changes stay, on top of it).
      const cur = draftRef.current;
      put(sent !== null && cur && shape(cur) !== sent ? withThumbs(cur, t) : fresh);
      if (sent === null) {
        log.current = [];
        // Another version: a history of its own.
        hist.current = emptyHistory();
        setSteps((n) => n + 1);
      }
      savingRef.current = null;
      setSaving(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load the timeline.");
    } finally {
      setLoading(false);
    }
  }, [versionId, put]);

  useEffect(() => {
    void load();
  }, [load]);

  // While a save renders, "changed" means changed since that save. `unrendered`: the draft isn't the version's render
  // (the live preview plays it), saved or not.
  const unrendered = useMemo(() => Boolean(draft && base.current && shape(draft) !== base.current.shape), [draft]);
  const dirty = useMemo(() => Boolean(draft && base.current && shape(draft) !== (saving ?? base.current.shape)), [draft, saving]);
  const duration = useMemo(() => (draft ? r3(draft.shots.reduce((s, x) => s + shotLen(x), 0)) : 0), [draft]);
  const sourceDuration = useCallback((assetId: string) => tl?.sources.find((s) => s.id === assetId)?.duration || 0, [tl]);

  const change = useCallback(
    (label: string, fn: (d: Draft) => Draft) => {
      const d = draftRef.current;
      if (!d) return;
      const out = fn(d);
      if (out === d) return;
      // Shots trimmed, moved, split or deleted: text stays on its footage, as the export will place it.
      const next = out.shots !== d.shots && out.graphics === d.graphics ? { ...out, graphics: followShots(d.graphics, d.shots, out.shots) } : out;
      hist.current = record(hist.current, snapshot(), label, Date.now());
      put(next);
      if (label && log.current[log.current.length - 1] !== label) log.current.push(label);
      setSteps((n) => n + 1);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- snapshot reads refs only
    [put],
  );

  /** Bring back a step of the history (an undo or a redo), on the timeline now open. */
  const restore = useCallback(
    (r: { history: History<{ draft: Draft; log: string[]; tl: TL | null }>; state: { draft: Draft; log: string[]; tl: TL | null }; label: string } | null, undid: boolean) => {
      if (!r) return;
      hist.current = r.history;
      const t = tlRef.current;
      const older = Boolean(t && r.state.tl !== t);
      // Made on another version (before a save landed): each shot shows this version's thumbnail for its footage.
      put(older ? withThumbs(r.state.draft, t!) : r.state.draft);
      // Undoing past a save takes back a change that's already saved: say that, not the saved changes, when it's sent.
      log.current = older && undid ? [`Undid: ${r.label}`] : r.state.log;
      setSteps((n) => n + 1);
    },
    [put],
  );
  const undo = useCallback(() => {
    if (draftRef.current) restore(undoStep(hist.current, snapshot()), true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- snapshot reads refs only
  }, [restore]);
  const redo = useCallback(() => {
    if (draftRef.current) restore(redoStep(hist.current, snapshot()), false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- snapshot reads refs only
  }, [restore]);

  /** Keep a shot inside its clip and at least 0.2 s long on screen. */
  const clampShot = useCallback(
    (s: DraftShot): DraftShot => {
      const max = sourceDuration(s.assetId) || Number.POSITIVE_INFINITY;
      const speed = Math.min(2, Math.max(0.5, s.speed || 1));
      const min = 0.2 * footageRate({ speed, velocity: s.velocity });
      let a = Math.max(0, Math.min(s.in, max));
      let b = Math.max(0, Math.min(s.out, max));
      if (b - a < min) {
        if (a + min <= max) b = a + min;
        else a = Math.max(0, b - min);
      }
      return { ...s, in: r3(a), out: r3(b), speed };
    },
    [sourceDuration],
  );

  const actions = useMemo(
    () => ({
      updateShot: (i: number, patch: Partial<DraftShot>, label: string) =>
        change(label, (d) => ({ ...d, shots: d.shots.map((s, k) => (k === i ? clampShot({ ...s, ...patch }) : s)) })),
      deleteShot: (i: number) => change(`Deleted shot ${i + 1}`, (d) => (d.shots.length > 1 ? { ...d, shots: d.shots.filter((_, k) => k !== i) } : d)),
      moveShot: (from: number, to: number) =>
        change(`Moved shot ${from + 1}`, (d) => {
          if (to < 0 || to >= d.shots.length || from === to) return d;
          const shots = [...d.shots];
          const [s] = shots.splice(from, 1);
          shots.splice(to, 0, s!);
          return { ...d, shots };
        }),
      duplicateShot: (i: number) =>
        change(`Duplicated shot ${i + 1}`, (d) => {
          const shots = [...d.shots];
          // The Character intro belongs to the opening shot only.
          shots.splice(i + 1, 0, { ...d.shots[i]!, key: newKey(), transitionIn: "cut", intro: undefined });
          return { ...d, shots };
        }),
      /** Split a shot at a time inside it (seconds from the shot's start on the timeline). */
      splitShot: (i: number, at: number) =>
        change(`Split shot ${i + 1}`, (d) => {
          const s = d.shots[i]!;
          const len = shotLen(s);
          if (at < 0.2 || at > len - 0.2) return d;
          // Each half keeps the shot's speed (and ramp), so the first half is exactly `at` seconds on screen.
          const cut = r3(s.in + at * footageRate(s));
          const shots = [...d.shots];
          shots.splice(i, 1, { ...s, out: cut }, { ...s, key: newKey(), in: cut, transitionIn: "cut", intro: undefined });
          return { ...d, shots };
        }),
      addShot: (assetId: string, start: number, len: number, after: number) =>
        change("Added a clip", (d) => {
          const shot = clampShot({
            key: newKey(),
            thumb: null,
            assetId,
            in: start,
            out: start + len,
            speed: 1,
            cx: 0.5,
            cy: 0.45,
            effect: "none" as Effect,
            strength: 0.5,
            transitionIn: "cut" as Transition,
            keepAudio: true,
          });
          const shots = [...d.shots];
          shots.splice(Math.min(shots.length, after + 1), 0, shot);
          return { ...d, shots };
        }),
      updateGraphic: (key: string, patch: Partial<DraftGraphic>, label = "Edited text") =>
        change(label, (d) => ({ ...d, graphics: d.graphics.map((g) => (g.key === key ? { ...g, ...patch } : g)) })),
      deleteGraphic: (key: string) => change("Removed text", (d) => ({ ...d, graphics: d.graphics.filter((g) => g.key !== key) })),
      addGraphic: (type: GraphicType, start: number, total: number): string => {
        const key = newKey();
        const len = type === "hook" ? 2.4 : type === "cta" ? 2.5 : type === "emphasis" ? 1 : 2;
        const s = type === "hook" ? 0 : type === "cta" ? Math.max(0, total - len) : Math.max(0, Math.min(start, total - len));
        const text = { hook: "Your hook here", callout: "Label", emphasis: "WAIT", cta: "Follow for more", number: "", list: "Top tips", progress: "" }[type];
        change(`Added ${type === "cta" ? "an end card" : type === "emphasis" ? "a big word" : `a ${type}`}`, (d) => ({
          ...d,
          graphics: [...d.graphics, { key, type, start: r3(s), end: r3(Math.min(total, s + len)), text, value: type === "number" ? "100" : undefined, items: type === "list" ? ["First", "Second", "Third"] : undefined }],
        }));
        return key;
      },
      setCaptions: (patch: Partial<Draft["captions"]>, label: string) => change(label, (d) => ({ ...d, captions: { ...d.captions, ...patch } })),
      fixWord: (assetId: string, src: number, text: string) =>
        change("Fixed captions", (d) => ({ ...d, fixes: { ...d.fixes, [wordKey(assetId, src)]: { assetId, src, text: text.trim().slice(0, 60) } } })),
      unfixWord: (assetId: string, src: number) =>
        change("", (d) => {
          const fixes = { ...d.fixes };
          delete fixes[wordKey(assetId, src)];
          return { ...d, fixes };
        }),
      setMusic: (patch: Partial<Draft["music"]>, label: string) => change(label, (d) => ({ ...d, music: { ...d.music, ...patch } })),
      setOriginalVolume: (v: number) => change("Clip volume", (d) => ({ ...d, originalAudioVolume: v })),
      setSfx: (v: boolean) => change(v ? "Sound effects on" : "Sound effects off", (d) => ({ ...d, sfx: v })),
      setFinish: (key: keyof Draft["finish"], v: boolean) =>
        change(`${{ broll: "B-roll", emojis: "Emojis", zooms: "Auto zooms" }[key]} ${v ? "on" : "off"}`, (d) => ({ ...d, finish: { ...d.finish, [key]: v } })),
      /** Discard: back to the version as rendered. Can be undone. */
      reset: () => {
        if (!base.current || !draftRef.current) return;
        hist.current = record(hist.current, snapshot(), "Discard", Date.now());
        put(base.current.draft);
        log.current = [];
        setSteps((n) => n + 1);
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- snapshot reads refs only
    [change, clampShot, put],
  );

  /** Only what changed, as a hand edit for the API, plus a short summary for the chat and version list. */
  const toEdit = useCallback((): { edit: ManualEdit; summary: string } | null => {
    if (!draft || !base.current) return null;
    const b = base.current.draft;
    const edit: ManualEdit = {};
    const shots = (d: Draft) => d.shots.map(({ key: _k, thumb: _t, ...s }) => s);
    const graphics = (d: Draft) => d.graphics.map(({ key: _k, ...g }) => ({ ...g, value: g.value ?? undefined, items: g.items ?? undefined }));
    if (JSON.stringify(shots(draft)) !== JSON.stringify(shots(b))) edit.shots = shots(draft);
    if (JSON.stringify(graphics(draft)) !== JSON.stringify(graphics(b))) edit.graphics = graphics(draft);
    if (JSON.stringify(draft.captions) !== JSON.stringify(b.captions)) edit.captions = draft.captions;
    const fixes = Object.values(draft.fixes);
    if (fixes.length) edit.captionEdits = fixes.map((f) => ({ assetId: f.assetId, start: f.src, text: f.text }));
    if (draft.music.enabled !== b.music.enabled || draft.music.volume !== b.music.volume) edit.music = { enabled: draft.music.enabled, volume: draft.music.volume };
    if (draft.originalAudioVolume !== b.originalAudioVolume) edit.originalAudioVolume = draft.originalAudioVolume;
    if (draft.sfx !== b.sfx) edit.sfx = draft.sfx;
    const finish = (Object.keys(draft.finish) as Array<keyof Draft["finish"]>).filter((k) => draft.finish[k] !== b.finish[k]);
    if (finish.length) edit.finish = Object.fromEntries(finish.map((k) => [k, draft.finish[k]]));
    if (!Object.keys(edit).length) return null;
    const labels = log.current.filter(Boolean);
    const summary = labels.length > 3 ? `${labels.slice(-3).join(" · ")} +${labels.length - 3} more` : labels.join(" · ") || "Edited the timeline";
    return { edit: { ...edit, summary: summary.slice(0, 200) }, summary };
  }, [draft]);

  /** "Save" sent the draft: it stays editable while the save renders. */
  const markSaving = useCallback(() => {
    if (!draft) return;
    const sent = shape(draft);
    savingRef.current = sent;
    setSaving(sent);
    log.current = [];
  }, [draft]);
  /** The save didn't happen (refused, or the render failed): the changes are unsaved again. */
  const saveFailed = useCallback(() => {
    savingRef.current = null;
    setSaving(null);
  }, []);

  const h = hist.current;
  return {
    tl,
    draft,
    loading,
    error,
    dirty,
    unrendered,
    saving: saving !== null,
    duration,
    sourceDuration,
    actions,
    toEdit,
    markSaving,
    saveFailed,
    reload: load,
    undo,
    redo,
    /** What Undo and Redo would bring back ("Trimmed shot 2"), or null when there's nothing to. */
    undoLabel: h.past.at(-1)?.label ?? null,
    redoLabel: h.future.at(-1)?.label ?? null,
  };
}

export type DraftApi = ReturnType<typeof useDraft>;
