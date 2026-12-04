import type { Metadata } from "next";
import Link from "next/link";
import { CaptionSample } from "@/components/art";
import { IconArrowRight } from "@/components/icons";
import { PageHero, TopLight } from "@/components/marketing/Landing";
import { Footer } from "@/components/marketing/Footer";
import { ShowcaseVideo } from "@/components/marketing/media";
import { clipById } from "@/components/marketing/showcase-data";
import { Scene, type SceneId } from "@/components/scenes";
import { ButtonLink } from "@/components/ui";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import { CAPTION_LANGUAGES, CAPTION_STYLE_IDS, LANGUAGE_NAMES } from "@/engine/types";
import { effectsOf, TEMPLATE_CATEGORIES, TEMPLATES } from "@/lib/formats";

export const metadata: Metadata = {
  title: "Templates",
  description: "Car edits, velocity edits, podcast clips, film looks and more. Pick a template, drop your footage, get a finished edit. Face or faceless.",
};

const TILE_SCENE: SceneId[] = ["podcast", "studio", "beach", "kitchen", "city", "sunset", "street", "gym", "city", "studio", "beach", "podcast"];
const login = (next: string) => `/login?next=${encodeURIComponent(next)}`;

const INTRO: Record<string, string> = {
  edits: "For footage with no one talking: cars, sport, gym, parties. Cut to the beat of the music with speed ramps, flashes and shakes.",
  lifestyle: "Trips, mornings, food and golden hour: calm pacing, a colour grade and labels that tell the story.",
  creator: "For someone talking to camera: pauses and filler words cut, word-by-word captions, a hook up front.",
};

const MORE = [
  { title: "Add captions", text: "Keep your own cut. KivoEdit adds word-by-word captions, key words, emojis and zooms.", href: "/app" },
  { title: "Long video → Shorts", text: "One podcast, interview or vlog in; two to five captioned Shorts out, each a different moment.", href: "/app" },
  { title: `Captions in ${CAPTION_LANGUAGES.length} languages`, text: CAPTION_LANGUAGES.map((l) => LANGUAGE_NAMES[l]).join(", ") + ", timed to the speech.", href: "/app" },
];

export default function TemplatesPage() {
  return (
    <>
      <div className="relative isolate overflow-hidden">
        <TopLight />
        <div className="mx-auto max-w-6xl px-5 pb-28 pt-16 sm:pt-24">
          <PageHero
            eyebrow="Templates"
            title={
              <>
                Pick a template. Get a <span className="accent">finished edit.</span>
              </>
            }
            sub="Each template sets the pacing, the effects, the colour, the captions and the music. Every card below is a real KivoEdit export of free stock footage. Change anything afterwards by chatting."
          />

          {TEMPLATE_CATEGORIES.map((c) => {
            const items = TEMPLATES.filter((f) => f.category === c.id && f.clip && clipById(f.clip));
            if (!items.length) return null;
            return (
              <section key={c.id} aria-labelledby={`t-${c.id}`} className="mt-20">
                <h2 id={`t-${c.id}`} className="text-[clamp(26px,3vw,38px)] font-medium tracking-[-0.03em] text-snow">
                  {c.label}
                </h2>
                <p className="mt-2 max-w-2xl text-fog">{INTRO[c.id]}</p>
                <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {items.map((f) => (
                    <Link key={f.id} href={login(`/app?format=${f.id}`)} data-reveal className="group block">
                      <span className="relative block aspect-[9/16] overflow-hidden rounded-[20px] border-[3px] border-white bg-volt-soft ring-1 ring-black/5 transition duration-200 group-hover:-translate-y-1 group-hover:shadow-[0_18px_34px_-18px_rgb(12_12_12/0.3)]">
                        <ShowcaseVideo clip={clipById(f.clip!)!} />
                      </span>
                      <span className="mt-3 block px-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-[15px] font-semibold text-snow">{f.label}</span>
                          <IconArrowRight className="size-4 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-snow" />
                        </span>
                        <span className="mt-0.5 block text-[13px] leading-snug text-fog">{effectsOf(f)}</span>
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}

          <section aria-labelledby="t-more" className="mt-24">
            <h2 id="t-more" className="text-[clamp(26px,3vw,38px)] font-medium tracking-[-0.03em] text-snow">
              Or start another way
            </h2>
            <div className="mt-8 grid gap-3 md:grid-cols-3">
              {MORE.map((m) => (
                <Link key={m.title} href={login(m.href)} data-reveal className="card card-hover flex flex-col rounded-[20px] p-5">
                  <span className="text-[17px] font-semibold text-snow">{m.title}</span>
                  <span className="mt-1.5 text-[14px] leading-relaxed text-fog">{m.text}</span>
                </Link>
              ))}
            </div>
          </section>

          <h2 className="mt-28 text-[clamp(34px,4.6vw,58px)] font-medium tracking-[-0.035em] text-snow">
            12 caption <span className="accent">styles.</span>
          </h2>
          <p className="mt-3 max-w-xl text-fog">Word by word, the spoken word lit up, in the language you choose. Every look uses the exact font file the export uses.</p>
          <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-3">
            {CAPTION_STYLE_IDS.map((id, i) => (
              <div key={id} data-reveal className="card card-hover overflow-hidden rounded-[20px]">
                <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden px-3">
                  <Scene id={TILE_SCENE[i]!} drift={false} />
                  <span className="relative">
                    <CaptionSample styleId={id} words={["this", "is", "your", "clip"]} active={1} size={1.05} />
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <p className="text-sm font-semibold text-snow">{CAPTION_STYLES[id].label}</p>
                  <p className="truncate text-xs text-faint">{CAPTION_STYLES[id].blurb}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-16 text-center">
            <ButtonLink href={login("/app")} size="lg">
              Try it on your footage <IconArrowRight className="size-4" />
            </ButtonLink>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
}
