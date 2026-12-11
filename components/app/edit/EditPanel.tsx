"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import { CAPTION_STYLE_IDS, type CaptionPosition, type CaptionStyleId, type Effect, type GraphicType, type Transition } from "@/engine/types";
import { IconPlus, IconRedo, IconTrash, IconUndo } from "../../icons";
import { Spinner, cx } from "../../ui";
import { Seg, Toggle } from "../../ui-client";
import { fmt } from "./format";
import { shotLen, wordKey, type DraftApi } from "./useDraft";

type Tab = "clips" | "captions" | "text" | "audio";

const EFFECTS: Array<{ id: Effect; label: string }> = [
  { id: "none", label: "None" },
  { id: "zoom_in", label: "Zoom in" },
  { id: "zoom_out", label: "Zoom out" },
  { id: "punch_in", label: "Punch in" },
  { id: "pan_left", label: "Pan left" },
  { id: "pan_right", label: "Pan right" },
  { id: "shake", label: "Shake" },
];
const TRANSITIONS: Array<{ id: Transition; label: string }> = [
  { id: "cut", label: "Cut" },
  { id: "flash", label: "Flash" },
  { id: "dip", label: "Dip" },
  { id: "zoom", label: "Zoom" },
  { id: "whip", label: "Whip" },
  { id: "glitch", label: "Glitch" },
  { id: "blur", label: "Blur" },
  { id: "leak", label: "Light leak" },
];
const SPEEDS = ["0.5", "0.75", "1", "1.25", "1.5", "2"] as const;
const SIZES = [
  { value: "0.85", label: "S" },
  { value: "1", label: "M" },
  { value: "1.2", label: "L" },
  { value: "1.4", label: "XL" },
] as const;
const ADD_TEXT: Array<{ type: GraphicType; label: string }> = [
  { type: "hook", label: "Hook" },
  { type: "callout", label: "Label" },
  { type: "emphasis", label: "Big word" },
  { type: "number", label: "Number" },
  { type: "list", label: "List" },
  { type: "cta", label: "End card" },
];
const GFX_NAME: Record<string, string> = { hook: "Hook", callout: "Label", number: "Number", list: "List", emphasis: "Big word", cta: "End card", progress: "Progress bar" };

const chip = (on: boolean) =>
  cx("rounded-lg border px-2.5 py-1.5 text-xs font-medium transition disabled:opacity-40", on ? "border-snow bg-snow text-white" : "border-edge text-snow/70 hover:border-edge-2 hover:text-snow");

function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <p className="mb-1.5 flex items-baseline justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-fog">
      <span>{children}</span>
      {hint && <span className="normal-case tracking-normal text-faint">{hint}</span>}
    </p>
  );
}

/** The undo shortcut's modifier as this machine shows it (⌘ on Apple devices). */
const MOD = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "⌘" : "Ctrl+";

/** Number field with − / + nudges (seconds). */
function Nudge({ label, value, onChange, step = 0.1, min = 0 }: { label: string; value: number; onChange: (v: number) => void; step?: number; min?: number }) {
  const [text, setText] = useState(value.toFixed(2));
  useEffect(() => setText(value.toFixed(2)), [value]);
  const commit = (v: number) => Number.isFinite(v) && onChange(Math.max(min, Math.round(v * 100) / 100));
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] text-fog">{label}</span>
      <span className="flex items-center rounded-lg border border-edge bg-night">
        <button type="button" aria-label={`${label} earlier`} onClick={() => commit(value - step)} className="h-8 w-8 text-fog hover:text-snow">
          −
        </button>
        <input
          inputMode="decimal"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => commit(Number(text))}
          onKeyDown={(e) => e.key === "Enter" && commit(Number(text))}
          className="h-8 w-full min-w-0 bg-transparent text-center font-mono text-xs text-snow outline-none"
        />
        <button type="button" aria-label={`${label} later`} onClick={() => commit(value + step)} className="h-8 w-8 text-fog hover:text-snow">
          +
        </button>
      </span>
    </label>
  );
}

export function EditPanel({
  api,
  selected,
  onSelect,
  selectedGraphic,
  onSelectGraphic,
  time,
  busy,
  liveTime = false,
  onRender,
}: {
  api: DraftApi;
  selected: number | null;
  onSelect: (i: number | null) => void;
  selectedGraphic: string | null;
  onSelectGraphic: (key: string | null) => void;
  time: number;
  busy: boolean;
  /** The player plays the draft itself (live preview), so the playhead is a moment of the draft. */
  liveTime?: boolean;
  onRender: () => void;
}) {
  const [tab, setTab] = useState<Tab>("clips");
  const { draft, tl, actions, dirty, duration, loading, error, undo, redo, undoLabel, redoLabel } = api;

  // Ctrl/Cmd+Z undoes, Shift+Ctrl/Cmd+Z and Ctrl+Y redo, as in every editor. In a text field the field's own undo runs.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const t = e.target as HTMLElement | null;
      const typing = t && (t.isContentEditable || t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && !/^(range|checkbox|radio|button|color)$/.test((t as HTMLInputElement).type)));
      if (typing) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((k === "z" && e.shiftKey) || (k === "y" && e.ctrlKey && !e.metaKey)) {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  // Selecting text on the timeline opens the Text tab; selecting a shot opens Clips.
  useEffect(() => {
    if (selectedGraphic) setTab("text");
  }, [selectedGraphic]);
  useEffect(() => {
    if (selected !== null) setTab("clips");
  }, [selected]);

  if (loading && !draft) {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 text-sm text-fog">
        <Spinner className="size-4" /> Loading the timeline…
      </div>
    );
  }
  if (error || !draft || !tl) {
    return <p className="m-4 rounded-xl bg-danger/15 px-3 py-2 text-xs text-danger">{error ?? "Make the first edit, then fine-tune it here."}</p>;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div role="tablist" aria-label="Edit" className="flex gap-1 border-b border-edge px-3 pt-2">
        {(
          [
            ["clips", "Clips"],
            ["captions", "Captions"],
            ["text", "Text"],
            ["audio", "Audio"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cx("-mb-px border-b-2 px-2.5 pb-2 text-[13px] font-medium transition", tab === id ? "border-snow text-snow" : "border-transparent text-fog hover:text-snow")}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="scroll-thin min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        {tab === "clips" && <ClipsTab api={api} selected={selected} onSelect={onSelect} time={time} liveTime={liveTime} />}
        {tab === "captions" && <CaptionsTab api={api} />}
        {tab === "text" && <TextTab api={api} selectedGraphic={selectedGraphic} onSelectGraphic={onSelectGraphic} time={time} liveTime={liveTime} />}
        {tab === "audio" && <AudioTab api={api} />}
      </div>

      <div className="border-t border-edge p-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={undo}
            disabled={!undoLabel}
            aria-label={undoLabel ? `Undo: ${undoLabel}` : "Undo"}
            title={undoLabel ? `Undo: ${undoLabel} (${MOD}Z)` : "Nothing to undo"}
            className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-edge text-snow transition hover:bg-black/[0.04] disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent"
          >
            <IconUndo className="size-[18px]" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!redoLabel}
            aria-label={redoLabel ? `Redo: ${redoLabel}` : "Redo"}
            title={redoLabel ? `Redo: ${redoLabel} (${MOD}Shift+Z)` : "Nothing to redo"}
            className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-edge text-snow transition hover:bg-black/[0.04] disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent"
          >
            <IconRedo className="size-[18px]" />
          </button>
          <button
            type="button"
            onClick={onRender}
            disabled={!dirty || busy}
            data-primary="true"
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-volt text-sm font-bold text-white btn-glow transition hover:bg-volt-bright active:translate-y-0.5 active:shadow-none disabled:bg-night-4 disabled:text-fog disabled:shadow-none"
          >
            {busy && <Spinner className="size-4" />}
            {busy ? (api.saving ? "Saving…" : "Rendering…") : dirty ? `Save changes · ${fmt(duration)}` : "No changes yet"}
          </button>
          {dirty && !busy && (
            <button type="button" onClick={actions.reset} className="h-10 rounded-xl px-3 text-xs font-medium text-fog hover:bg-black/[0.04] hover:text-snow">
              Discard
            </button>
          )}
        </div>
        <p className="mt-2 text-center text-[11px] text-faint">Hand edits are free — they don&apos;t use your AI changes.</p>
      </div>
    </div>
  );
}

/* ---------------- Clips ---------------- */

function ClipsTab({ api, selected, onSelect, time, liveTime }: { api: DraftApi; selected: number | null; onSelect: (i: number | null) => void; time: number; liveTime: boolean }) {
  const { draft, tl, actions, sourceDuration } = api;
  // The playhead is a moment of the draft when the live preview plays it, or when nothing changed since the render.
  const inDraft = liveTime || !api.unrendered;
  const [addFrom, setAddFrom] = useState(tl?.sources[0]?.id ?? "a1");
  const [addStart, setAddStart] = useState(0);
  const [addLen, setAddLen] = useState(3);
  if (!draft || !tl) return null;
  const s = selected !== null ? draft.shots[selected] : undefined;
  const name = (id: string) => tl.sources.find((x) => x.id === id)?.name ?? id;
  // A clip filmed in another shape than the video (e.g. sideways footage in a vertical edit) can show the whole shot.
  const offShapeSrc = (id: string) => {
    const src = tl.sources.find((x) => x.id === id);
    if (!src?.width || !src.height || !tl.width || !tl.height) return false;
    const r = tl.width / tl.height;
    return Math.abs(src.width / src.height - r) / r > 0.25;
  };

  let start = 0;
  if (s && selected !== null) for (let k = 0; k < selected; k++) start += shotLen(draft.shots[k]!);
  const local = time - start;
  const canSplit = Boolean(s) && inDraft && local > 0.2 && s !== undefined && local < shotLen(s) - 0.2;
  const srcMax = sourceDuration(addFrom);

  return (
    <>
      {s && selected !== null ? (
        <section aria-label={`Shot ${selected + 1}`} className="space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-snow">
                Shot {selected + 1} <span className="font-normal text-fog">of {draft.shots.length}</span>
              </p>
              <p className="truncate text-xs text-fog" title={name(s.assetId)}>
                {name(s.assetId)} · {shotLen(s).toFixed(2)}s on the timeline
              </p>
            </div>
            <button type="button" onClick={() => onSelect(null)} className="text-xs text-fog hover:text-snow">
              Done
            </button>
          </div>

          <div>
            <Label hint={sourceDuration(s.assetId) ? `clip is ${sourceDuration(s.assetId).toFixed(1)}s` : undefined}>Trim</Label>
            <div className="grid grid-cols-2 gap-2">
              <Nudge label="Starts at" value={s.in} onChange={(v) => actions.updateShot(selected, { in: Math.min(v, s.out - 0.2) }, `Trimmed shot ${selected + 1}`)} />
              <Nudge label="Ends at" value={s.out} onChange={(v) => actions.updateShot(selected, { out: Math.max(v, s.in + 0.2) }, `Trimmed shot ${selected + 1}`)} />
            </div>
          </div>

          <div>
            <Label>Speed</Label>
            <Seg value={String(s.speed) as (typeof SPEEDS)[number]} options={SPEEDS.map((v) => ({ value: v, label: `${v}×` }))} onChange={(v) => actions.updateShot(selected, { speed: Number(v) }, `Speed of shot ${selected + 1}`)} />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-edge bg-night-3 px-3 py-2.5">
            <span className="text-xs text-snow/85">
              Speed ramp <span className="block text-[11px] text-fog">Races in, then slow motion. Mutes this clip&apos;s sound.</span>
            </span>
            <Toggle
              checked={Boolean(s.velocity)}
              onChange={(v) => actions.updateShot(selected, v ? { velocity: true, keepAudio: false } : { velocity: undefined }, v ? `Speed ramp on shot ${selected + 1}` : `Speed ramp off on shot ${selected + 1}`)}
              label="Speed ramp"
            />
          </div>

          <div>
            <Label>Motion</Label>
            <div className="flex flex-wrap gap-1.5">
              {EFFECTS.map((e) => (
                <button key={e.id} type="button" aria-pressed={s.effect === e.id} onClick={() => actions.updateShot(selected, { effect: e.id }, `Motion on shot ${selected + 1}`)} className={chip(s.effect === e.id)}>
                  {e.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label hint={selected === 0 ? "the first shot always cuts in" : undefined}>Transition in</Label>
            <div className="flex flex-wrap gap-1.5">
              {TRANSITIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  disabled={selected === 0}
                  aria-pressed={s.transitionIn === t.id}
                  onClick={() => actions.updateShot(selected, { transitionIn: t.id }, `Transition into shot ${selected + 1}`)}
                  className={chip(s.transitionIn === t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {offShapeSrc(s.assetId) && (
            <div>
              <Label hint="this clip is a different shape than the video">Fit</Label>
              <Seg
                value={s.fit === "blur" ? "blur" : "crop"}
                options={[
                  { value: "crop", label: "Fill the frame" },
                  { value: "blur", label: "Whole shot" },
                ]}
                onChange={(v) => actions.updateShot(selected, { fit: v === "blur" ? "blur" : undefined }, v === "blur" ? `Whole shot ${selected + 1} on a blurred fill` : `Shot ${selected + 1} fills the frame`)}
              />
            </div>
          )}

          <div>
            <Label hint="where the frame is cropped">Framing</Label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={s.cx}
              aria-label="Horizontal framing"
              onChange={(e) => actions.updateShot(selected, { cx: Number(e.target.value) }, `Reframed shot ${selected + 1}`)}
              className="w-full accent-[#0c0c0c]"
            />
            <div className="flex justify-between text-[10px] text-faint">
              <span>Left</span>
              <span>Centre</span>
              <span>Right</span>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-edge bg-night-3 px-3 py-2.5">
            <span className="text-xs text-snow/85">Stabilize shaky footage</span>
            <Toggle checked={Boolean(s.stabilize)} onChange={(v) => actions.updateShot(selected, { stabilize: v || undefined }, v ? `Stabilized shot ${selected + 1}` : `Stabilizing off on shot ${selected + 1}`)} label="Stabilize shaky footage" />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-edge bg-night-3 px-3 py-2.5">
            <span className="text-xs text-snow/85">Play this clip&apos;s sound</span>
            <Toggle checked={s.keepAudio} onChange={(v) => actions.updateShot(selected, v ? { keepAudio: true, velocity: undefined } : { keepAudio: false }, `Sound on shot ${selected + 1}`)} label="Play this clip's sound" />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={selected === 0} onClick={() => (actions.moveShot(selected, selected - 1), onSelect(selected - 1))} className={chip(false)}>
              ← Move earlier
            </button>
            <button type="button" disabled={selected === draft.shots.length - 1} onClick={() => (actions.moveShot(selected, selected + 1), onSelect(selected + 1))} className={chip(false)}>
              Move later →
            </button>
            <button type="button" disabled={!canSplit} title={inDraft ? "Pause inside this shot to split it there" : "Save first to split at the playhead"} onClick={() => actions.splitShot(selected, local)} className={chip(false)}>
              Split at playhead
            </button>
            <button type="button" onClick={() => actions.duplicateShot(selected)} className={chip(false)}>
              Duplicate
            </button>
          </div>
          <button
            type="button"
            disabled={draft.shots.length < 2}
            onClick={() => {
              actions.deleteShot(selected);
              onSelect(draft.shots.length > 1 ? Math.max(0, Math.min(selected, draft.shots.length - 2)) : null);
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-danger/40 px-3 py-2 text-xs font-medium text-danger transition hover:bg-danger/10 disabled:opacity-40"
          >
            <IconTrash className="size-3.5" /> Delete shot
          </button>
        </section>
      ) : (
        <section className="rounded-xl border border-dashed border-edge-2 p-4 text-sm text-fog">
          <p className="font-medium text-snow">Select a shot in the timeline</p>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-xs">
            <li>Drag shots to reorder them</li>
            <li>Trim, change speed, motion and transitions</li>
            <li>Pause on a frame and split a shot there</li>
            <li>← → to move between shots, Alt + ← → to move a shot, Delete to remove it</li>
          </ul>
        </section>
      )}

      <section aria-label="Add a clip" className="space-y-2 border-t border-edge pt-4">
        <Label>Add from your clips</Label>
        <select value={addFrom} onChange={(e) => setAddFrom(e.target.value)} className="h-9 w-full rounded-lg border border-edge bg-night px-2 text-xs text-snow outline-none focus:border-snow/50" aria-label="Clip to add from">
          {tl.sources.map((src) => (
            <option key={src.id} value={src.id}>
              {src.name}
              {src.duration ? ` · ${src.duration.toFixed(1)}s` : ""}
            </option>
          ))}
        </select>
        <div className="grid grid-cols-2 gap-2">
          <Nudge label="From (s)" value={addStart} onChange={(v) => setAddStart(srcMax ? Math.min(v, Math.max(0, srcMax - 0.3)) : v)} step={0.5} />
          <Nudge label="Length (s)" value={addLen} onChange={(v) => setAddLen(Math.max(0.3, v))} step={0.5} />
        </div>
        <button
          type="button"
          onClick={() => {
            actions.addShot(addFrom, addStart, addLen, selected ?? draft.shots.length - 1);
            onSelect((selected ?? draft.shots.length - 1) + 1);
          }}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-edge-2 bg-night-3 px-3 py-2 text-xs font-semibold text-snow transition hover:border-snow/40"
        >
          <IconPlus className="size-3.5" /> Add {selected !== null ? `after shot ${selected + 1}` : "at the end"}
        </button>
      </section>
    </>
  );
}

/* ---------------- Captions ---------------- */

function CaptionsTab({ api }: { api: DraftApi }) {
  const { draft, tl, actions } = api;
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState("");
  const words = useMemo(() => tl?.words ?? [], [tl]);
  if (!draft || !tl) return null;
  const c = draft.captions;
  const size = SIZES.reduce((best, s) => (Math.abs(Number(s.value) - c.size) < Math.abs(Number(best.value) - c.size) ? s : best), SIZES[1]);

  const save = (w: (typeof words)[number]) => {
    const t = text.trim();
    if (t === w.text) actions.unfixWord(w.assetId, w.src);
    else actions.fixWord(w.assetId, w.src, t);
    setEditing(null);
  };

  return (
    <>
      <div className="flex items-center justify-between rounded-xl border border-edge bg-night-3 px-3 py-2.5">
        <span className="text-sm text-snow">Show captions</span>
        <Toggle checked={c.enabled} onChange={(v) => actions.setCaptions({ enabled: v }, v ? "Captions on" : "Captions off")} label="Show captions" />
      </div>

      {tl.lookShowsWords && <p className="px-1 text-xs leading-relaxed text-fog">The Headline look shows every word itself, so captions stay off while it&apos;s on (a translation still shows).</p>}

      <div className={cx(!c.enabled && "pointer-events-none opacity-40")}>
        <Label>Style</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {CAPTION_STYLE_IDS.map((id) => {
            const st = CAPTION_STYLES[id];
            return (
              <button
                key={id}
                type="button"
                aria-pressed={c.style === id}
                onClick={() => actions.setCaptions({ style: id as CaptionStyleId }, `Captions: ${st.label}`)}
                className={cx("flex h-14 flex-col items-center justify-center gap-0.5 rounded-lg border px-1 transition", c.style === id ? "border-snow bg-surface" : "border-edge bg-night hover:border-edge-2")}
              >
                <span
                  className="max-w-full truncate text-[15px] leading-none"
                  style={{ fontFamily: st.family ? `"${st.family}"` : undefined, fontWeight: st.weight, color: st.highlight !== st.color ? st.highlight : st.color, textTransform: st.uppercase ? "uppercase" : undefined, fontStyle: st.italic ? "italic" : undefined }}
                >
                  {st.label}
                </span>
                <span className="text-[9.5px] text-faint">{st.uppercase ? "CAPS" : "Aa"}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={cx("grid grid-cols-2 gap-3", !c.enabled && "pointer-events-none opacity-40")}>
        <div>
          <Label>Position</Label>
          <Seg<CaptionPosition>
            value={c.position}
            options={[
              { value: "top", label: "Top" },
              { value: "middle", label: "Mid" },
              { value: "bottom", label: "Low" },
            ]}
            onChange={(v) => actions.setCaptions({ position: v }, `Captions at the ${v}`)}
          />
        </div>
        <div>
          <Label>Size</Label>
          <Seg value={size.value} options={SIZES.map((s) => ({ value: s.value, label: s.label }))} onChange={(v) => actions.setCaptions({ size: Number(v) }, "Caption size")} />
        </div>
      </div>

      <div>
        <Label hint={tl.transcriptAvailable ? "click a word to fix it" : undefined}>Transcript</Label>
        {tl.transcriptAvailable ? (
          <div className="rounded-xl border border-edge bg-night p-3 text-[13.5px] leading-[1.9]">
            {words.map((w) => {
              const k = wordKey(w.assetId, w.src) + "@" + w.start;
              const fix = draft.fixes[wordKey(w.assetId, w.src)];
              if (editing === k) {
                return (
                  <input
                    key={k}
                    autoFocus
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onBlur={() => save(w)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") save(w);
                      if (e.key === "Escape") setEditing(null);
                    }}
                    aria-label={`Fix the word “${w.text}”`}
                    className="mx-0.5 inline-block w-24 rounded border border-snow bg-night-3 px-1 text-[13px] text-snow outline-none"
                  />
                );
              }
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setEditing(k);
                    setText(fix?.text ?? w.text);
                  }}
                  className={cx(
                    "mx-[1px] rounded px-0.5 transition hover:bg-black/[0.05]",
                    fix && (fix.text ? "bg-night-4 text-snow underline decoration-snow/40 underline-offset-4" : "text-faint line-through"),
                    !fix && "text-snow/85",
                  )}
                  title={`${fmt(w.start)}${fix ? ` · was “${w.text}”` : ""}`}
                >
                  {fix ? fix.text || w.text : w.text}
                </button>
              );
            })}
            {!words.length && <span className="text-fog">No speech in this version.</span>}
          </div>
        ) : (
          <p className="rounded-xl border border-edge bg-night-3 p-3 text-xs text-fog">
            This version has no transcript, so there&apos;s nothing to correct yet. Captions need speech recognition — turn captions on and render to add them.
          </p>
        )}
        {Object.keys(draft.fixes).length > 0 && <p className="mt-2 text-[11px] text-fog">Fixed words stay fixed in later versions too. Clear a word&apos;s text to hide it.</p>}
      </div>
    </>
  );
}

/* ---------------- Text ---------------- */

function TextTab({ api, selectedGraphic, onSelectGraphic, time, liveTime }: { api: DraftApi; selectedGraphic: string | null; onSelectGraphic: (k: string | null) => void; time: number; liveTime: boolean }) {
  const { draft, actions, duration } = api;
  const inDraft = liveTime || !api.unrendered;
  const refs = useRef<Record<string, HTMLDivElement | null>>({});
  useEffect(() => {
    if (selectedGraphic) refs.current[selectedGraphic]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedGraphic]);
  if (!draft) return null;
  const list = [...draft.graphics].sort((a, b) => a.start - b.start);
  const at = inDraft ? time : 0;

  return (
    <>
      <div>
        <Label hint={inDraft ? "added at the playhead" : undefined}>Add</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {ADD_TEXT.map((a) => (
            <button key={a.type} type="button" onClick={() => onSelectGraphic(actions.addGraphic(a.type, at, duration))} className="inline-flex items-center justify-center gap-1 rounded-lg border border-edge bg-night-3 px-2 py-2 text-xs font-medium text-snow/85 transition hover:border-snow/40 hover:text-snow">
              <IconPlus className="size-3" /> {a.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        {list.length === 0 && <p className="rounded-xl border border-dashed border-edge-2 p-4 text-xs text-fog">No text on this video yet. A hook in the first two seconds keeps people watching.</p>}
        {list.map((g) => (
          <div
            key={g.key}
            ref={(el) => {
              refs.current[g.key] = el;
            }}
            onFocusCapture={() => onSelectGraphic(g.key)}
            className={cx("space-y-2 rounded-xl border p-3 transition", selectedGraphic === g.key ? "border-snow bg-white" : "border-edge bg-night-3")}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-faint">{GFX_NAME[g.type] ?? g.type}</span>
              <button type="button" onClick={() => actions.deleteGraphic(g.key)} aria-label={`Remove ${GFX_NAME[g.type] ?? "text"}`} className="flex size-7 items-center justify-center rounded-lg text-fog hover:bg-black/[0.04] hover:text-danger">
                <IconTrash className="size-3.5" />
              </button>
            </div>
            {g.type === "number" && (
              <input
                value={g.value ?? ""}
                maxLength={16}
                onChange={(e) => actions.updateGraphic(g.key, { value: e.target.value })}
                aria-label="Number"
                placeholder="e.g. 10K, $5,000, 73%"
                className="h-9 w-full rounded-lg border border-edge bg-night px-2.5 font-sans text-sm font-bold text-snow outline-none focus:border-snow/50"
              />
            )}
            {g.type !== "progress" && (
              <input
                value={g.text}
                maxLength={80}
                onChange={(e) => actions.updateGraphic(g.key, { text: e.target.value })}
                aria-label={g.type === "number" ? "Label" : g.type === "list" ? "List title" : "Text"}
                placeholder={g.type === "number" ? "Label (e.g. followers)" : "Text"}
                className="h-9 w-full rounded-lg border border-edge bg-night px-2.5 text-sm text-snow outline-none focus:border-snow/50"
              />
            )}
            {g.type === "list" && (
              <textarea
                value={(g.items ?? []).join("\n")}
                rows={3}
                onChange={(e) =>
                  actions.updateGraphic(g.key, {
                    items: e.target.value
                      .split("\n")
                      .map((x) => x.slice(0, 42))
                      .slice(0, 5),
                  })
                }
                aria-label="List items, one per line"
                className="w-full resize-none rounded-lg border border-edge bg-night px-2.5 py-2 text-xs text-snow outline-none focus:border-snow/50"
              />
            )}
            <div className="grid grid-cols-2 gap-2">
              <Nudge label="Shows at" value={g.start} onChange={(v) => actions.updateGraphic(g.key, { start: Math.min(v, Math.max(0, g.end - 0.5)) }, "Moved text")} />
              <Nudge label="Until" value={g.end} onChange={(v) => actions.updateGraphic(g.key, { end: Math.min(duration, Math.max(v, g.start + 0.5)) }, "Moved text")} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/* ---------------- Audio ---------------- */

function AudioTab({ api }: { api: DraftApi }) {
  const { draft, tl, actions } = api;
  if (!draft || !tl) return null;
  const hadMusic = Boolean(tl.music);
  return (
    <>
      <div className="space-y-3 rounded-xl border border-edge bg-night-3 p-3">
        <div className="flex items-center justify-between">
          <span className="text-sm text-snow">Music</span>
          <Toggle checked={draft.music.enabled} onChange={(v) => actions.setMusic({ enabled: v }, v ? "Music on" : "Music off")} label="Music" />
        </div>
        {!hadMusic && draft.music.enabled && <p className="text-[11px] text-fog">KivoEdit picks a track that matches the style when you render.</p>}
        <label className={cx("block", !draft.music.enabled && "pointer-events-none opacity-40")}>
          <span className="mb-1 flex justify-between text-[11px] text-fog">
            <span>Music volume</span>
            <span className="font-mono">{Math.round(draft.music.volume * 100)}%</span>
          </span>
          <input type="range" min={0} max={1.5} step={0.05} value={draft.music.volume} onChange={(e) => actions.setMusic({ volume: Number(e.target.value) }, "Music volume")} className="w-full accent-[var(--color-volt)]" />
        </label>
      </div>

      <label className="block rounded-xl border border-edge bg-night-3 p-3">
        <span className="mb-1 flex justify-between text-[11px] text-fog">
          <span>Clip sound (voices, ambience)</span>
          <span className="font-mono">{Math.round(draft.originalAudioVolume * 100)}%</span>
        </span>
        <input type="range" min={0} max={2} step={0.05} value={draft.originalAudioVolume} onChange={(e) => actions.setOriginalVolume(Number(e.target.value))} className="w-full accent-[var(--color-volt)]" />
      </label>

      <div className="flex items-center justify-between rounded-xl border border-edge bg-night-3 px-3 py-2.5">
        <span className="text-sm text-snow">Sound effects</span>
        <Toggle checked={draft.sfx} onChange={actions.setSfx} label="Sound effects" />
      </div>
      {([
        ["broll", "B-roll cutaways", "Stock footage when you name something you can see"],
        ["emojis", "Emojis on captions", "3D emojis pop up on words that have one"],
        ["zooms", "Auto zooms", "Zooms land on your key words"],
      ] as const).map(([key, label, hint]) => (
        <div key={key} className="flex items-center justify-between gap-3 rounded-xl border border-edge bg-night-3 px-3 py-2.5">
          <span className="min-w-0">
            <span className="block text-sm text-snow">{label}</span>
            <span className="block text-[11px] text-fog">{hint}</span>
          </span>
          <Toggle checked={draft.finish[key]} onChange={(v) => actions.setFinish(key, v)} label={label} />
        </div>
      ))}
      {tl.finish.credits.length > 0 && (
        <p className="px-1 text-[11px] leading-relaxed text-fog">
          B-roll: {tl.finish.credits.join(" · ")}. Stock footage from{" "}
          <a className="underline" href="https://www.pexels.com" target="_blank" rel="noreferrer">
            Pexels
          </a>{" "}
          and{" "}
          <a className="underline" href="https://pixabay.com" target="_blank" rel="noreferrer">
            Pixabay
          </a>
          .
        </p>
      )}
    </>
  );
}
