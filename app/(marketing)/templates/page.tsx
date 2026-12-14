import type { Metadata } from "next";
import Link from "next/link";
import { CaptionSample } from "@/components/art";
import { IconArrowRight, IconCaptions, IconScissors, IconType } from "@/components/icons";
import { EndCard } from "@/components/marketing/EndCard";
import { Footer } from "@/components/marketing/Footer";
import { Showcase } from "@/components/marketing/LandingSections";
import { CaptionWords, ClipHero, Cut } from "@/components/marketing/Signature";
import { TimelineRail, type RailClip } from "@/components/marketing/TimelineRail";
import { Scene, type SceneId } from "@/components/scenes";
import { StyleCrew } from "@/components/site/StyleCrew";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import { CAPTION_LANGUAGES, CAPTION_STYLE_IDS, LANGUAGE_NAMES } from "@/engine/types";
import { currentOffer, START_HREF } from "@/lib/offer";
import { PRO_STYLES } from "@/lib/styles";

// Cached and re-rendered every 10 minutes, so the announcement bar and buttons follow the server's settings (lib/offer.ts).
export const revalidate = 600;

// The styles page. It stays at /templates: /styles was once sent to /templates permanently, and browsers remember
// that.
export const metadata: Metadata = {
  title: "Styles and templates",
  description: "Nine styles, each with its own AI editing skill and knitted friend. Pick a style, drop your footage, get a finished edit. Face or faceless.",
  alternates: { canonical: "/templates" },
};

const MORE = [
  { Icon: IconCaptions, title: "Add captions", text: "Keep your own cut. Kivo adds word-by-word captions, key words, emojis and zooms." },
  { Icon: IconScissors, title: "Long video to Shorts", text: "One podcast, interview or vlog in; two to five captioned Shorts out, each a different moment." },
  { Icon: IconType, title: `Captions in ${CAPTION_LANGUAGES.length} languages`, text: `${CAPTION_LANGUAGES.map((l) => LANGUAGE_NAMES[l]).join(", ")}, timed to the speech.` },
];

const TILE_SCENE: SceneId[] = ["podcast", "studio", "beach", "kitchen", "city", "sunset", "street", "gym", "city", "studio", "beach", "podcast"];

const RAIL: RailClip[] = [
  { id: "crew", label: "The crew", color: "#7c4dff" },
  { id: "videos", label: "Watch", color: "#ff1461" },
  { id: "more", label: "Other ways", color: "#ff8a3d" },
  { id: "captions", label: "Captions", color: "#f5b400" },
  { id: "end", label: "Wrap", color: "#3461d1" },
];

/** The styles, as an edit: the crew, every style playing, other ways in, the caption styles, the end card. */
export default function TemplatesPage() {
  const offer = currentOffer();
  return (
    <>
      <ClipHero
        clip="Clip 01"
        eyebrow="Styles"
        title="Every style, ready for your clips"
        sub="Each one sets the cut, the captions, the graphics, the colour and the music. Every video here is a real KivoEdit edit of free stock footage. Change anything after by chatting with Kivo."
      >
        <div className="mt-8 flex flex-wrap justify-center gap-2.5">
          <Link href={START_HREF} className="if-out pill pill-ink pill-lg">
            Try a style free <IconArrowRight className="size-4" />
          </Link>
          <Link href="/app" className="if-in pill pill-ink pill-lg">
            Open KivoEdit <IconArrowRight className="size-4" />
          </Link>
          <a href="#captions" className="pill pill-white pill-lg">
            {CAPTION_STYLE_IDS.length} caption styles
          </a>
        </div>
      </ClipHero>

      {PRO_STYLES.length > 0 && <StyleCrew id="crew" headingId="crew-h" dark />}

      <Cut time="00:00:15" label="Clip 02 · Watch them play" />
      <Showcase />

      <Cut time="00:00:30" label="Clip 03 · Other ways in" />
      <section id="more" aria-labelledby="more-h" className="scroll-mt-28 px-5 pb-16 pt-6">
        <div className="mx-auto max-w-[1180px]">
          <h2 id="more-h" className="text-center text-[clamp(30px,3.6vw,44px)] font-semibold tracking-[-0.035em] text-snow">
            <CaptionWords text="Or start another way" />
          </h2>
          <ul className="mt-10 grid gap-3 sm:gap-4 md:grid-cols-3">
            {MORE.map((m) => (
              <li key={m.title} data-reveal data-tilt="6" className="relative rounded-[24px]">
                <Link href={START_HREF} className="group flex h-full flex-col rounded-[24px] border border-edge bg-white p-6 transition duration-300 hover:-translate-y-1 hover:shadow-soft">
                  <span aria-hidden className="grid size-11 place-items-center rounded-[14px] bg-hot/15 text-hot">
                    <m.Icon className="size-5" />
                  </span>
                  <span className="mt-4 flex items-center justify-between gap-3 text-[19px] font-semibold tracking-[-0.02em] text-snow">
                    {m.title}
                    <IconArrowRight className="size-4 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-snow" />
                  </span>
                  <span className="mt-2 text-[15px] leading-relaxed text-fog">{m.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Cut time="00:00:45" label="Clip 04 · Captions" />
      {/* Below the fold: drawn (and its caption fonts fetched) only when it scrolls near. */}
      <section id="captions" aria-labelledby="captions-h" className="scroll-mt-28 px-5 pb-20 pt-6 [contain-intrinsic-size:auto_1100px] [content-visibility:auto]">
        <div className="mx-auto max-w-[1180px]">
          <div className="mx-auto mb-10 max-w-2xl text-center">
            <h2 id="captions-h" className="text-[clamp(30px,3.6vw,44px)] font-semibold tracking-[-0.035em] text-snow">
              <CaptionWords text={`${CAPTION_STYLE_IDS.length} caption styles`} />
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-[17px] leading-[1.55] text-fog">Word by word, the spoken word lit up, in the language you choose. Each sample uses the same font file as the export.</p>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
            {CAPTION_STYLE_IDS.map((id, i) => (
              <li key={id} data-tilt="8" className="group relative overflow-hidden rounded-[22px] border-[3px] border-white bg-white shadow-[0_14px_30px_-18px_rgb(21_26_58/0.45)] ring-1 ring-black/5 transition duration-300 hover:-translate-y-1 sm:rounded-[26px]">
                <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden px-3">
                  <Scene id={TILE_SCENE[i % TILE_SCENE.length]!} drift={false} />
                  <span className="relative">
                    <CaptionSample styleId={id} words={["this", "is", "your", "clip"]} active={1} size={1.05} />
                  </span>
                </div>
                <div className="px-4 py-3">
                  <p className="text-[14.5px] font-semibold text-snow">{CAPTION_STYLES[id].label}</p>
                  <p className="truncate text-[12.5px] text-faint">{CAPTION_STYLES[id].blurb}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <EndCard offer={offer} />
      <Footer />
      <TimelineRail clips={RAIL} />
    </>
  );
}
