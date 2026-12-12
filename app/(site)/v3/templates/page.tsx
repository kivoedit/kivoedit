import type { Metadata } from "next";
import Link from "next/link";
import { CaptionSample } from "@/components/art";
import { IconArrowRight } from "@/components/icons";
import { clipById, type ShowcaseClip } from "@/components/marketing/showcase-data";
import { Scene, type SceneId } from "@/components/scenes";
import { SectionHead } from "@/components/site/SectionHead";
import { ClosingCta } from "@/components/site/SiteFaq";
import { StyleCrew } from "@/components/site/StyleCrew";
import { LOOKS, lookCards, StyleCard } from "@/components/site/StyleGallery";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import { CAPTION_LANGUAGES, CAPTION_STYLE_IDS, LANGUAGE_NAMES } from "@/engine/types";
import { effectsOf, TEMPLATES, type Format } from "@/lib/formats";
import { currentOffer, START_HREF } from "@/lib/offer";
import { PRO_STYLES } from "@/lib/styles";

// Cached and re-rendered every 10 minutes, so the offer bar and buttons follow the server's settings (lib/offer.ts).
export const revalidate = 600;

// The new site's styles page, previewed by founders (proxy.ts sends them here from /templates). It stays at
// /templates: /styles was once sent to /templates permanently, and browsers remember that.
export const metadata: Metadata = {
  title: "Styles and templates",
  description: "Designed looks, car and velocity edits, podcast clips, film looks and more. Pick a style, drop your footage, get a finished edit. Face or faceless.",
  alternates: { canonical: "/templates" },
  robots: { index: false, follow: false },
};

const withClip = (fs: Format[]) =>
  fs.map((f) => (f.clip ? { f, clip: clipById(f.clip) } : null)).filter((c): c is { f: Format; clip: ShowcaseClip } => Boolean(c?.clip));

/** The page's groups: the designed looks first, then the templates by kind (lib/formats.ts). */
function groups() {
  const looks = new Set(LOOKS);
  return [
    { id: "looks", title: "Designed looks", intro: "For someone talking to camera. Each look brings its own graphics, captions and sound, and some put the words behind you.", cards: lookCards(), effects: false },
    { id: "edits", title: "Viral edits", intro: "For footage with no one talking: cars, sport, gym, parties. Cut to the beat with speed ramps, flashes and shakes.", cards: withClip(TEMPLATES.filter((f) => f.category === "edits")), effects: true },
    { id: "lifestyle", title: "Lifestyle", intro: "Trips, mornings, food and golden hour: calm pacing, a colour grade and labels that tell the story.", cards: withClip(TEMPLATES.filter((f) => f.category === "lifestyle")), effects: true },
    { id: "talking", title: "Talking videos", intro: "Pauses and filler words cut, word-by-word captions and a hook up front.", cards: withClip(TEMPLATES.filter((f) => f.category === "creator" && !looks.has(f.id))), effects: true },
  ].filter((g) => g.cards.length);
}

const MORE = [
  { title: "Add captions", text: "Keep your own cut. Kivo adds word-by-word captions, key words, emojis and zooms." },
  { title: "Long video to Shorts", text: "One podcast, interview or vlog in; two to five captioned Shorts out, each a different moment." },
  { title: `Captions in ${CAPTION_LANGUAGES.length} languages`, text: `${CAPTION_LANGUAGES.map((l) => LANGUAGE_NAMES[l]).join(", ")}, timed to the speech.` },
];

const TILE_SCENE: SceneId[] = ["podcast", "studio", "beach", "kitchen", "city", "sunset", "street", "gym", "city", "studio", "beach", "podcast"];

export default function TemplatesV3() {
  const offer = currentOffer();
  const gs = groups();
  return (
    <>
      <div className="px-5 pt-12 sm:pt-16">
        <SectionHead
          as="h1"
          eyebrow="Styles"
          title="Every style, ready for your clips"
          sub="Each one sets the cut, the captions, the graphics, the colour and the music. Every video here is a real KivoEdit edit of free stock footage. Change anything after by chatting with Kivo."
        />
        <nav aria-label="Kinds of style" className="mx-auto mt-8 flex max-w-[780px] flex-wrap justify-center gap-2">
          {PRO_STYLES.length > 0 && (
            <a href="#pro" className="pill pill-white pill-sm">
              Pro styles
            </a>
          )}
          {gs.map((g) => (
            <a key={g.id} href={`#${g.id}`} className="pill pill-white pill-sm">
              {g.title}
            </a>
          ))}
          <a href="#captions" className="pill pill-white pill-sm">
            Caption styles
          </a>
        </nav>
      </div>

      <StyleCrew id="pro" headingId="pro-h" />

      {gs.map((g) => (
        <section key={g.id} id={g.id} aria-labelledby={`${g.id}-h`} className="scroll-mt-24 px-5 pt-16 sm:pt-24">
          <div className="mx-auto max-w-[1180px]">
            <div className="flex flex-col gap-2 px-1 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
              <h2 id={`${g.id}-h`} className="shrink-0 font-display text-[clamp(28px,3.6vw,42px)] font-extrabold leading-[1.05] tracking-[-0.035em] text-ink">
                {g.title}
              </h2>
              <p className="max-w-[34rem] text-[15.5px] leading-relaxed text-fog lg:text-right">{g.intro}</p>
            </div>
            <ul className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {g.cards.map(({ f, clip }) => (
                <StyleCard key={f.id} f={f} clip={clip} sub={g.effects ? effectsOf(f) : f.blurb} />
              ))}
            </ul>
          </div>
        </section>
      ))}

      <section aria-labelledby="more-h" className="px-5 pt-16 sm:pt-24">
        <div className="mx-auto max-w-[1180px]">
          <h2 id="more-h" className="px-1 font-display text-[clamp(28px,3.6vw,42px)] font-extrabold tracking-[-0.035em] text-ink">
            Or start another way
          </h2>
          <ul className="mt-7 grid gap-3 sm:gap-4 md:grid-cols-3">
            {MORE.map((m) => (
              <li key={m.title}>
                <Link href={START_HREF} className="group flex h-full flex-col rounded-[26px] bg-surface p-6 transition-colors hover:bg-night-4">
                  <span className="flex items-center justify-between gap-3 font-display text-[21px] font-extrabold tracking-[-0.02em] text-ink">
                    {m.title}
                    <IconArrowRight className="size-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                  </span>
                  <span className="mt-2 text-[15px] leading-relaxed text-fog">{m.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Below the fold: drawn (and its caption fonts fetched) only when it scrolls near. */}
      <section id="captions" aria-labelledby="captions-h" className="scroll-mt-24 px-5 py-16 [contain-intrinsic-size:auto_1100px] [content-visibility:auto] sm:py-24">
        <div className="mx-auto max-w-[1180px]">
          <SectionHead id="captions-h" eyebrow="Captions" title={`${CAPTION_STYLE_IDS.length} caption styles`} sub="Word by word, the spoken word lit up, in the language you choose. Each sample uses the same font file as the export." />
          <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
            {CAPTION_STYLE_IDS.map((id, i) => (
              <li key={id} className="overflow-hidden rounded-[22px] bg-white shadow-[inset_0_0_0_1px_var(--color-edge)] sm:rounded-[26px]">
                <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden px-3">
                  <Scene id={TILE_SCENE[i % TILE_SCENE.length]!} drift={false} />
                  <span className="relative">
                    <CaptionSample styleId={id} words={["this", "is", "your", "clip"]} active={1} size={1.05} />
                  </span>
                </div>
                <div className="px-4 py-3">
                  <p className="text-[14.5px] font-semibold text-ink">{CAPTION_STYLES[id].label}</p>
                  <p className="truncate text-[12.5px] text-faint">{CAPTION_STYLES[id].blurb}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <ClosingCta offer={offer} />
    </>
  );
}
