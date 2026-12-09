"use client";
import { useState } from "react";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import { CAPTION_STYLE_IDS, type CaptionStyleId } from "@/engine/types";
import { FORMATS, TEMPLATE_CATEGORIES, type TemplateCategory } from "@/lib/formats";
import { CaptionSample } from "../art";
import { IconReference, IconSpark, IconWand } from "../icons";
import { clipById, ShowcaseVideo } from "../marketing/media";
import { Scene, type SceneId } from "../scenes";
import { cx } from "../ui";

const TILE_SCENES: SceneId[] = ["podcast", "studio", "beach", "kitchen", "city", "sunset", "street", "gym", "city", "studio", "beach", "podcast"];
const SAMPLE = ["this", "is", "your", "clip"];

const tile = (on: boolean) =>
  cx(
    "group relative aspect-[9/16] w-full overflow-hidden rounded-[18px] border-[3px] border-white text-left outline-none transition duration-200",
    on ? "ring-[3px] ring-snow ring-offset-2 ring-offset-white" : "ring-1 ring-black/5 hover:-translate-y-1 hover:shadow-[0_18px_34px_-18px_rgb(12_12_12/0.3)] focus-visible:ring-[3px] focus-visible:ring-snow/60",
  );

function Check() {
  return <span className="absolute right-2 top-2 z-10 flex size-6 items-center justify-center rounded-full bg-deep text-[12px] font-bold text-white shadow">✓</span>;
}

function Label({ title, sub }: { title: string; sub: string }) {
  return (
    // z-10: playing videos get their own compositing layer and would otherwise paint over the label.
    <span className="chip-glass pointer-events-none absolute inset-x-1.5 bottom-1.5 z-10 rounded-[12px] px-2.5 py-2">
      <span className="block text-[13px] font-semibold leading-tight text-ink">{title}</span>
      <span className="mt-0.5 block truncate text-[11px] text-fog">{sub}</span>
    </span>
  );
}

/**
 * The template library: every card is a real KivoEdit edit of free stock footage, playing muted while on screen.
 * Viral edits (cars, sport, gym, parties) need no one talking; creator templates cut someone talking to camera.
 */
export function StyleGrid({ value, onPick, reference = null, onReference }: { value: string; onPick: (id: string) => void; reference?: string | null; onReference?: () => void }) {
  const [cat, setCat] = useState<TemplateCategory | "all">("all");
  const all = FORMATS.filter((f) => f.mode === "edit" && f.category && f.clip && clipById(f.clip));
  const items = cat === "all" ? all : all.filter((f) => f.category === cat);
  const tabs: Array<{ id: TemplateCategory | "all"; label: string; count: number }> = [
    { id: "all", label: "All", count: all.length + (onReference ? 2 : 1) },
    ...TEMPLATE_CATEGORIES.map((c) => ({ ...c, count: all.filter((f) => f.category === c.id).length })),
  ];
  return (
    <div>
      <div role="tablist" aria-label="Template type" className="no-scrollbar -mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1">
        {tabs.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={cat === c.id}
            onClick={() => setCat(c.id)}
            className={cx("h-9 shrink-0 rounded-full px-4 text-[13.5px] font-semibold transition", cat === c.id ? "bg-deep text-white" : "border border-edge bg-white text-fog hover:text-snow")}
          >
            {c.label}
            <span className={cx("ml-1.5 text-[12px] font-medium", cat === c.id ? "text-white/60" : "text-faint")}>{c.count}</span>
          </button>
        ))}
      </div>
      <div role="radiogroup" aria-label="Template" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cat === "all" && (
          <button type="button" role="radio" aria-checked={value === "auto" && !reference} onClick={() => onPick("auto")} className={cx(tile(value === "auto" && !reference), "bg-surface")}>
            <span className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 pb-14 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-white text-snow shadow-[0_8px_24px_-12px_rgb(12_12_12/0.35)] ring-1 ring-black/5">
                <IconSpark className="size-6" />
              </span>
              <span className="text-[13px] leading-snug text-fog">KivoEdit watches your footage and picks the template</span>
            </span>
            {value === "auto" && !reference && <Check />}
            <Label title="AI decides" sub="Best for most videos" />
          </button>
        )}
        {cat === "all" && onReference && (
          // "Edit like this video": the user's own reference instead of a template.
          <button type="button" role="radio" aria-checked={Boolean(reference)} onClick={onReference} className={cx(tile(Boolean(reference)), "bg-deep")}>
            <span className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 pb-14 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-white/10 text-white ring-1 ring-white/15">
                <IconReference className="size-6" />
              </span>
              <span className="text-[13px] leading-snug text-white/70">{reference ? "KivoEdit will copy how this video is edited" : "Upload a video you love. Yours gets edited the same way"}</span>
            </span>
            {reference && <Check />}
            <Label title="Edit like a video" sub={reference ?? "Copy any edit's style"} />
          </button>
        )}
        {items.map((f) => {
          const on = value === f.id;
          return (
            <button key={f.id} type="button" role="radio" aria-checked={on} aria-label={`${f.label}: ${f.blurb}`} onClick={() => onPick(on ? "auto" : f.id)} className={cx(tile(on), "bg-volt-soft")}>
              <ShowcaseVideo clip={clipById(f.clip!)!} />
              {on && <Check />}
              <Label title={f.label} sub={f.blurb} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Caption looks for "Add captions": each tile shows the style on a scene, the second word lit like it will be. */
export function CaptionGrid({ value, onPick }: { value: CaptionStyleId | "auto"; onPick: (id: CaptionStyleId | "auto") => void }) {
  return (
    <div role="radiogroup" aria-label="Caption style" className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
      <button type="button" role="radio" aria-checked={value === "auto"} onClick={() => onPick("auto")} className={cx(tile(value === "auto"), "bg-surface")}>
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 pb-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-white text-snow shadow-[0_8px_24px_-12px_rgb(12_12_12/0.35)] ring-1 ring-black/5">
            <IconWand className="size-6" />
          </span>
          <span className="text-[13px] leading-snug text-fog">Picked to suit your video</span>
        </span>
        {value === "auto" && <Check />}
        <Label title="Match my video" sub="KivoEdit chooses" />
      </button>
      {CAPTION_STYLE_IDS.map((id, i) => {
        const on = value === id;
        const s = CAPTION_STYLES[id];
        return (
          <button key={id} type="button" role="radio" aria-checked={on} aria-label={`${s.label} captions`} onClick={() => onPick(on ? "auto" : id)} className={cx(tile(on), "bg-night-4")}>
            <Scene id={TILE_SCENES[i % TILE_SCENES.length]!} drift={false} className="absolute inset-0" />
            <span className="absolute inset-x-2 top-[48%] z-[1] flex justify-center">
              <CaptionSample styleId={id} words={SAMPLE} active={1} size={0.82} />
            </span>
            {on && <Check />}
            <Label title={s.label} sub={s.blurb} />
          </button>
        );
      })}
    </div>
  );
}

/** Long video → Shorts: what happens, in three steps. */
export function ShortsSteps() {
  const steps = [
    ["Drop one long video", "A podcast, interview, vlog or YouTube video. Up to your plan's minutes."],
    ["KivoEdit finds the moments", "It reads the whole thing and picks the parts that stand on their own: a tip, a story, a laugh."],
    ["Get your Shorts", "Each one vertical, cut tight, captioned, with a hook. Switch between them and edit any by chatting."],
  ];
  return (
    <ol className="grid gap-3 sm:grid-cols-3">
      {steps.map(([t, d], i) => (
        <li key={t} className="rounded-[18px] border border-edge bg-surface p-4">
          <span className="flex size-8 items-center justify-center rounded-full bg-deep text-[13px] font-bold text-white">{i + 1}</span>
          <p className="mt-3 text-[15px] font-semibold text-snow">{t}</p>
          <p className="mt-1 text-[13.5px] leading-relaxed text-fog">{d}</p>
        </li>
      ))}
    </ol>
  );
}
