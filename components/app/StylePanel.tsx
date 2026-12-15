"use client";
import { useEffect, useMemo, useState } from "react";
import { DESIGN_INFO } from "@/engine/design";
import { VIBE_PRESETS } from "@/engine/presets";
import { DESIGNS, FX_INFO, FX_KEYS, GRADE_IDS, GRADE_INFO, GRAPHICS_LEVELS, VIBES, type EditOptions, type FxKey, type GradeId } from "@/engine/types";
import { FORMATS } from "@/lib/formats";
import { clipById } from "../marketing/showcase-data";
import { Spinner, cx } from "../ui";
import { Seg, Toggle } from "../ui-client";

/**
 * The editor's Style tab: the designed look, the editing style, the colour grade, the template effects and the motion
 * graphics, picked directly instead of in words. "Re-edit" sends them as one settings change (lib/actions.ts
 * SettingsInput): KivoEdit plans the edit again with them, as an AI change, and the earlier versions stay.
 */

type Look = "none" | (typeof DESIGNS)[number];
type Grade = "auto" | GradeId | "none";
interface Choice {
  design: Look;
  vibe: EditOptions["vibe"];
  grade: Grade;
  fx: Record<FxKey, boolean>;
  graphics: EditOptions["graphics"];
}
export interface StyleSettings {
  design?: Look;
  vibe?: EditOptions["vibe"];
  grade?: Grade;
  fx?: Partial<Record<FxKey, boolean>>;
  graphics?: EditOptions["graphics"];
}

const choiceOf = (o: EditOptions): Choice => ({
  design: o.design ?? "none",
  vibe: o.vibe,
  grade: o.colorGrade === false ? "none" : (o.fx?.grade ?? "auto"),
  fx: Object.fromEntries(FX_KEYS.map((k) => [k, Boolean(o.fx?.[k])])) as Record<FxKey, boolean>,
  graphics: o.graphics ?? "subtle",
});

/** Only what changed, as the settings the revise API takes. */
function changesOf(now: Choice, pick: Choice): StyleSettings {
  const s: StyleSettings = {};
  if (pick.design !== now.design) s.design = pick.design;
  if (pick.vibe !== now.vibe) s.vibe = pick.vibe;
  if (pick.grade !== now.grade) s.grade = pick.grade;
  const fx = FX_KEYS.filter((k) => pick.fx[k] !== now.fx[k]);
  if (fx.length) s.fx = Object.fromEntries(fx.map((k) => [k, pick.fx[k]]));
  if (pick.graphics !== now.graphics) s.graphics = pick.graphics;
  return s;
}

const lookLabel = (d: Look) => (d === "none" ? "No look" : DESIGN_INFO[d].label);
const gradeLabel = (g: Grade) => (g === "auto" ? "The style's own" : g === "none" ? "No grade" : GRADE_INFO[g].label);
const GRAPHICS_LABEL: Record<EditOptions["graphics"], string> = { off: "Off", subtle: "Subtle", rich: "Rich" };

/** The change in a few words, for the button's line ("Velvet look · Cinematic style · speed ramps on"). */
function summaryOf(s: StyleSettings): string {
  const parts: string[] = [];
  if (s.design) parts.push(s.design === "none" ? "No look" : `${lookLabel(s.design)} look`);
  if (s.vibe) parts.push(`${VIBE_PRESETS[s.vibe].label} style`);
  if (s.grade) parts.push(s.grade === "auto" ? "the style's own grade" : s.grade === "none" ? "no grade" : `${GRADE_INFO[s.grade].label} grade`);
  for (const [k, v] of Object.entries(s.fx ?? {})) parts.push(`${FX_INFO[k as FxKey].label.toLowerCase()} ${v ? "on" : "off"}`);
  if (s.graphics) parts.push(`${GRAPHICS_LABEL[s.graphics].toLowerCase()} motion graphics`);
  const text = parts.join(" · ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Each look's showcase example (npm run showcase): its poster, and its clip for the picked card. */
const EXAMPLES = Object.fromEntries(
  DESIGNS.map((d) => {
    const clip = clipById(FORMATS.find((f) => f.id === d)?.clip ?? "");
    return [d, clip ? { src: clip.src, poster: clip.poster } : null];
  }),
) as Record<(typeof DESIGNS)[number], { src: string; poster: string } | null>;

/** Clips may play: not on a weak device (lite tier), not with reduced motion or Save-Data. */
function useMotionOk() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    setOk(document.documentElement.dataset.tier !== "lite" && !matchMedia("(prefers-reduced-motion: reduce)").matches && !conn?.saveData);
  }, []);
  return ok;
}

function Label({ children, hint }: { children: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <p className="mb-2.5 flex items-baseline justify-between gap-3 text-[13px] font-semibold text-snow">
      <span>{children}</span>
      {hint && <span className="truncate text-[12px] font-normal text-faint">{hint}</span>}
    </p>
  );
}

const NowTag = () => <span className="rounded-full bg-white/92 px-1.5 py-0.5 text-[10px] font-bold text-snow shadow-sm">Now</span>;

export function StylePanel({
  options,
  busy,
  freeLeft,
  onApply,
}: {
  /** The settings of the version on screen. */
  options: EditOptions;
  /** A change is being made or sent: the panel can be browsed, not applied. */
  busy: boolean;
  /** Free AI changes left for this video (null while the plan loads). */
  freeLeft: number | null;
  /** Send the settings; resolves true once the change has started. */
  onApply: (settings: StyleSettings, summary: string) => Promise<boolean>;
}) {
  const now = useMemo(() => choiceOf(options), [options]);
  const [pick, setPick] = useState<Choice>(now);
  const [sending, setSending] = useState(false);
  const motionOk = useMotionOk();
  const changes = useMemo(() => changesOf(now, pick), [now, pick]);
  const changed = Object.keys(changes).length > 0;
  const summary = changed ? summaryOf(changes) : "";
  const music = options.music === "auto";
  const set = (patch: Partial<Choice>) => setPick((p) => ({ ...p, ...patch }));

  const apply = async () => {
    if (!changed || busy || sending) return;
    setSending(true);
    try {
      await onApply(changes, summary);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="scroll-thin @container min-h-0 flex-1 space-y-6 overflow-y-auto p-4">
        <p className="rounded-[14px] bg-surface px-3.5 py-3 text-[13px] leading-relaxed text-fog">Pick a look and a style. Kivo re-edits your video with them, and your earlier versions stay.</p>

        <section aria-labelledby="style-look">
          <Label hint={pick.design === "none" ? undefined : DESIGN_INFO[pick.design].matte === "none" ? "Made from a voiceover, with no one on screen" : "Made for someone talking to camera"}>
            <span id="style-look">Look</span>
          </Label>
          <div role="radiogroup" aria-labelledby="style-look" className="grid grid-cols-3 gap-2 @lg:grid-cols-4 @2xl:grid-cols-5">
            {(["none", ...DESIGNS] as Look[]).map((d) => {
              const ex = d === "none" ? null : EXAMPLES[d];
              const on = pick.design === d;
              return (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={d === "none" ? "No look" : `${lookLabel(d)}: ${DESIGN_INFO[d].blurb}`}
                  onClick={() => set({ design: d })}
                  className={cx(
                    "group relative aspect-[9/16] overflow-hidden rounded-[14px] bg-night-4 text-left outline-none transition active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-volt",
                    on ? "ring-[2.5px] ring-volt ring-offset-2 ring-offset-white" : "ring-1 ring-edge hover:ring-edge-2",
                  )}
                >
                  {ex ? (
                    on && motionOk ? (
                      <video key={ex.src} src={ex.src} poster={ex.poster} muted loop playsInline autoPlay preload="metadata" className="absolute inset-0 size-full object-cover" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element -- small static posters, lazy
                      <img src={ex.poster} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                    )
                  ) : (
                    <span aria-hidden className="knit absolute inset-0 grid place-items-center bg-surface">
                      <span className="size-9 rounded-full border-2 border-dashed border-edge-2" />
                    </span>
                  )}
                  {ex && <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-[rgb(21_26_58/0.85)] to-transparent" />}
                  {now.design === d && (
                    <span className="absolute left-1.5 top-1.5">
                      <NowTag />
                    </span>
                  )}
                  <span className={cx("absolute inset-x-0 bottom-0 p-2 text-[12px] font-semibold leading-tight", ex ? "text-white" : "text-snow")}>{lookLabel(d)}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-2.5 min-h-[2.5em] text-[12.5px] leading-snug text-fog">
            {pick.design === "none" ? (
              "The classic graphics, without a designed scene."
            ) : (
              <>
                <span className="font-semibold text-snow">{lookLabel(pick.design)}:</span> {DESIGN_INFO[pick.design].blurb}. It brings its own captions and takes a few minutes longer: you&apos;re cut out of every frame.
              </>
            )}
          </p>
        </section>

        <section aria-labelledby="style-vibe">
          <Label>
            <span id="style-vibe">Editing style</span>
          </Label>
          <div role="radiogroup" aria-labelledby="style-vibe" className="grid grid-cols-2 gap-1.5 @2xl:grid-cols-3">
            {VIBES.map((v) => {
              const p = VIBE_PRESETS[v];
              const on = pick.vibe === v;
              return (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set({ vibe: v })}
                  className={cx("relative rounded-[14px] border px-3 py-2.5 text-left transition active:scale-[0.98]", on ? "border-volt bg-[var(--ke-wash)] shadow-[0_0_0_2px_rgb(52_97_209/0.12)]" : "border-edge bg-white hover:border-edge-2")}
                >
                  <span className={cx("flex items-center gap-1.5 text-[13px] font-semibold", on ? "text-volt" : "text-snow")}>
                    {p.label}
                    {now.vibe === v && <span className="ml-auto rounded-full bg-surface px-1.5 py-0.5 text-[10px] font-bold text-faint ring-1 ring-edge">Now</span>}
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-[11.5px] leading-snug text-fog">{p.description}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="style-grade">
          <Label hint={gradeLabel(pick.grade)}>
            <span id="style-grade">Colour grade</span>
          </Label>
          <div role="radiogroup" aria-labelledby="style-grade" className="grid grid-cols-4 gap-x-1 gap-y-3 @md:grid-cols-7">
            {(["auto", ...GRADE_IDS, "none"] as Grade[]).map((g) => {
              const on = pick.grade === g;
              const bg =
                g === "auto"
                  ? `conic-gradient(from 200deg, ${VIBE_PRESETS[pick.vibe].accent}, #f4a259, #4cc9f0, ${VIBE_PRESETS[pick.vibe].accent})`
                  : g === "none"
                    ? undefined
                    : `linear-gradient(135deg, ${GRADE_INFO[g].swatch[0]} 0 45%, ${GRADE_INFO[g].swatch[1]} 55% 100%)`;
              return (
                <button key={g} type="button" role="radio" aria-checked={on} aria-label={gradeLabel(g)} onClick={() => set({ grade: g })} className="flex flex-col items-center gap-1.5 rounded-lg py-1 outline-none focus-visible:ring-2 focus-visible:ring-volt">
                  <span
                    aria-hidden
                    className={cx("relative size-9 rounded-full transition", on ? "ring-[2.5px] ring-volt ring-offset-2 ring-offset-white" : "ring-1 ring-edge", g === "none" && "bg-white")}
                    style={bg ? { background: bg } : undefined}
                  >
                    {g === "none" && <span className="absolute left-1/2 top-1/2 h-px w-7 -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-fog" />}
                  </span>
                  <span className={cx("text-center text-[10.5px] leading-tight", on ? "font-semibold text-snow" : "text-fog")}>{g === "auto" ? "Style's own" : g === "none" ? "None" : GRADE_INFO[g].label}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="style-fx">
          <Label>
            <span id="style-fx">Effects</span>
          </Label>
          <div className="space-y-1.5">
            {FX_KEYS.map((k) => {
              const info = FX_INFO[k];
              return (
                <div key={k} className="flex items-center gap-3 rounded-[14px] border border-edge bg-surface px-3.5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-snow">
                      {info.label}
                      {now.fx[k] && <span className="ml-1.5 rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold text-faint ring-1 ring-edge">Now</span>}
                    </p>
                    <p className="text-[11.5px] leading-snug text-fog">
                      {info.blurb}
                      {info.beats && !music && <span className="font-medium text-snow"> · needs library music</span>}
                    </p>
                  </div>
                  <Toggle checked={pick.fx[k]} onChange={(v) => set({ fx: { ...pick.fx, [k]: v } })} label={info.label} />
                </div>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="style-graphics">
          <Label hint="Hooks, labels, numbers and lists">
            <span id="style-graphics">Motion graphics</span>
          </Label>
          <Seg value={pick.graphics} onChange={(v) => set({ graphics: v })} options={GRAPHICS_LEVELS.map((g) => ({ value: g, label: GRAPHICS_LABEL[g] }))} />
        </section>
      </div>

      <div className="border-t border-edge bg-white p-3">
        <p aria-live="polite" className="mb-2 line-clamp-2 min-h-[2.4em] text-[12.5px] leading-snug text-fog">
          {changed ? summary : "Nothing picked yet: your video keeps its current style."}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={apply}
            disabled={!changed || busy || sending}
            data-primary="true"
            className={cx(
              "inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-[12px] text-[14px] font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed",
              changed && !busy ? "btn-glow bg-volt text-white" : sending ? "btn-glow bg-volt text-white" : "bg-night-4 text-faint",
            )}
          >
            {sending && <Spinner className="size-4" />}
            {sending ? "Starting…" : busy ? "Kivo is working on a change" : "Re-edit with this style"}
          </button>
          {changed && !sending && (
            <button type="button" onClick={() => setPick(now)} className="h-10 rounded-[12px] px-3 text-[13px] font-medium text-fog transition hover:bg-surface hover:text-snow">
              Reset
            </button>
          )}
        </div>
        <p className="mt-2 text-center text-[11.5px] text-faint">
          {freeLeft === null ? "An AI change: the edit is planned again." : freeLeft > 0 ? `Uses 1 of your ${freeLeft} free AI change${freeLeft === 1 ? "" : "s"} for this video.` : "Uses 1 video from your plan."}
        </p>
      </div>
    </div>
  );
}
