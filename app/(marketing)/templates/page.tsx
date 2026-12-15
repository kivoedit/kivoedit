import type { Metadata } from "next";
import Link from "next/link";
import { CaptionSample } from "@/components/art";
import { buddyFor } from "@/components/brand/buddy-art";
import { Kivo } from "@/components/brand/Kivo";
import type { KivoMood } from "@/components/brand/kivo-art";
import { Stitched } from "@/components/brand/Stitch";
import { IconArrowRight } from "@/components/icons";
import { Footer } from "@/components/marketing/Footer";
import { clipById } from "@/components/marketing/showcase-data";
import { CrewCta, d, SectionHead, SiteHero } from "@/components/site/PageKit";
import { TemplateLibrary, type LibraryItem } from "@/components/site/TemplateLibrary";
import { Scene, type SceneId } from "@/components/scenes";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import { CAPTION_LANGUAGES, CAPTION_STYLE_IDS, LANGUAGE_NAMES } from "@/engine/types";
import { effectsOf, FORMATS, TEMPLATE_CATEGORIES, TEMPLATES, type Format } from "@/lib/formats";

export const metadata: Metadata = {
  title: "Templates",
  description: "Car edits, velocity edits, podcast clips, film looks and more. Pick a template, drop your footage, get a finished edit. Face or faceless.",
};

const TILE_SCENE: SceneId[] = ["podcast", "studio", "beach", "kitchen", "city", "sunset", "street", "gym", "city", "studio", "beach", "podcast"];
const login = (next: string) => `/login?next=${encodeURIComponent(next)}`;

/** The library's own shelf for the two ways in that aren't a look: "AI decides" and "Add captions". */
const QUICK = { id: "quick", label: "Quick starts" };

/** What each shelf is for, in the words of the template's audience (lib/formats.ts categories). */
const SHELF_LABEL: Record<string, string> = { creator: "Talking to camera", edits: "No one on screen", lifestyle: "Lifestyle", quick: "Quick start" };

/** Other ways to start, each done by the crew member whose job it is. */
const MORE: Array<{ who: "snip" | "cap" | "kivo"; mood: KivoMood; title: string; text: string; href: string }> = [
  { who: "snip", mood: "snip", title: "Long video → Shorts", text: "One podcast, interview or vlog in; two to five captioned Shorts out, each a different moment.", href: login("/app") },
  { who: "cap", mood: "idle", title: `Captions in ${CAPTION_LANGUAGES.length} languages`, text: `${CAPTION_LANGUAGES.map((l) => LANGUAGE_NAMES[l]).join(", ")}, timed to the speech.`, href: login("/app") },
  { who: "kivo", mood: "listen", title: "Edit from your own AI", text: "Connect Claude, ChatGPT, Cursor or Codex and ask it for the video. KivoEdit does the editing.", href: login("/app/connections") },
];

function item(f: Format, group: string): LibraryItem {
  const clip = f.clip ? clipById(f.clip) : null;
  const buddy = buddyFor(f.design ?? (f.id === "auto" ? "auto" : null));
  return {
    id: f.id,
    label: f.label,
    blurb: f.blurb,
    detail: f.id === "auto" ? "Kivo watches your footage, then picks the template and style that fit it" : effectsOf(f),
    captions: f.captionNote ?? (f.captions === "auto" ? "Picked for your video" : CAPTION_STYLES[f.captions].label),
    group,
    groupLabel: SHELF_LABEL[group] ?? group,
    buddy: buddy === "auto" ? null : buddy,
    clip: clip ? { src: clip.src, poster: clip.poster } : null,
    href: login(`/app?format=${f.id}`),
  };
}

/**
 * Templates: a creative library (filter, search, real edits playing), the caption styles drawn in their real fonts,
 * other ways to start, and the call to action. Each card opens the app with that template picked, as before.
 */
export default function TemplatesPage() {
  const library: LibraryItem[] = [
    ...TEMPLATES.filter((f) => f.clip && clipById(f.clip)).map((f) => item(f, f.category!)),
    ...FORMATS.filter((f) => !f.category && (f.id === "auto" || (f.clip && clipById(f.clip)))).map((f) => item(f, QUICK.id)),
  ];
  // Talking to camera first: most of the looks are for someone speaking.
  const order = ["creator", "edits", "lifestyle"];
  const shelves = [...TEMPLATE_CATEGORIES].sort((a, b) => (order.indexOf(a.id) + 99) % 99 - ((order.indexOf(b.id) + 99) % 99));
  const groups = [...shelves.map((c) => ({ id: c.id, label: SHELF_LABEL[c.id] ?? c.label })), { id: QUICK.id, label: QUICK.label }];
  const posters = ["look-gilded", "look-notebook", "look-pulse", "look-velvet"].map((id) => clipById(id)).filter((c): c is NonNullable<typeof c> => Boolean(c));

  return (
    <div className="overflow-x-clip">
      <SiteHero
        id="templates-h"
        eyebrow="Templates"
        title={
          <>
            Pick a template. Get a <Stitched delay={650}>finished edit.</Stitched>
          </>
        }
        sub="Each template sets the pacing, the effects, the colour, the captions and the music. Every card is a real KivoEdit export of free stock footage. Change anything afterwards by chatting."
        art={
          <div aria-hidden className="max-xl:hidden">
            {posters.map((c, k) => (
              <span key={c.id} className={`tpl-poster tpl-poster-${k}`} style={d(240 + k * 90)}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a 40 KB poster still */}
                <img src={c.poster} alt="" width={540} height={960} loading="eager" decoding="async" />
              </span>
            ))}
          </div>
        }
      >
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a href="#library" className="btn btn-primary btn-lg w-full sm:w-auto">
            Browse the library <IconArrowRight className="size-4 rotate-90" />
          </a>
          <Link href="/styles" className="btn btn-white btn-lg w-full sm:w-auto">
            Meet the style friends
          </Link>
        </div>
        <ul className="mt-7 flex flex-wrap items-center justify-center gap-2 text-[13.5px] font-medium text-fog">
          {[`${TEMPLATES.length} templates`, `${CAPTION_STYLE_IDS.length} caption styles`, `${CAPTION_LANGUAGES.length} caption languages`, "Face or faceless"].map((t) => (
            <li key={t} className="rounded-full bg-white px-3.5 py-1.5 ring-1 ring-edge">
              {t}
            </li>
          ))}
        </ul>
      </SiteHero>

      <section id="library" aria-labelledby="library-h" className="px-5 pt-20 sm:px-6 sm:pt-24">
        <div className="mx-auto max-w-[1180px]">
          <SectionHead left id="library-h" eyebrow="The library" title="Every template, playing" sub="Filter by the kind of footage you have, or search. Tap a card to start a video with it." className="mb-8" />
          <TemplateLibrary items={library} groups={groups} />
        </div>
      </section>

      <section aria-labelledby="caps-h" className="px-5 pt-28 sm:px-6">
        <div className="mx-auto max-w-[1180px]">
          <SectionHead
            left
            id="caps-h"
            eyebrow="Caption styles"
            title={`${CAPTION_STYLE_IDS.length} ways to say it`}
            sub="Word by word, the spoken word lit up, in the language you choose. Every style uses the exact font file the export uses."
            className="mb-10"
          />
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {CAPTION_STYLE_IDS.map((id, i) => (
              <li key={id} data-reveal style={d((i % 4) * 60)} className="cap-card">
                <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden px-3">
                  <Scene id={TILE_SCENE[i % TILE_SCENE.length]!} drift={false} />
                  <span className="relative">
                    <CaptionSample styleId={id} words={["this", "is", "your", "clip"]} active={1} size={1.05} />
                  </span>
                </div>
                <div className="px-4 py-3">
                  <p className="text-[14.5px] font-semibold text-snow">{CAPTION_STYLES[id].label}</p>
                  <p className="mt-0.5 truncate text-[12.5px] text-faint">{CAPTION_STYLES[id].blurb}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="more-h" className="px-5 pt-28 sm:px-6">
        <div className="mx-auto max-w-[1180px]">
          <SectionHead left id="more-h" eyebrow="More ways in" title="Or start another way" className="mb-10" />
          <ul className="grid gap-4 md:grid-cols-3">
            {MORE.map((m, k) => (
              <li key={m.title} data-reveal style={d(k * 80)}>
                <Link href={m.href} className="more-card group">
                  <Kivo character={m.who} mood={m.mood} size={78} still nap={false} tap={false} />
                  <span className="mt-4 flex items-center justify-between gap-2 font-display text-[21px] font-bold leading-tight tracking-[-0.03em] text-snow">
                    {m.title}
                    <IconArrowRight aria-hidden className="size-4 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-volt" />
                  </span>
                  <span className="mt-2 block text-[15px] leading-[1.6] text-fog">{m.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="pt-28">
        <CrewCta title="Your footage, any template" sub="Drop your clips, pick a card, and get a finished video you can change by chatting." who="cap" mood="wave" say="I'll do the captions. Every word." />
      </div>
      <div className="h-16 sm:h-20" />
      <Footer />
    </div>
  );
}
