import type { Metadata } from "next";
import { CaptionSample } from "@/components/art";
import { IconArrowRight } from "@/components/icons";
import { PageHero, TopLight } from "@/components/marketing/Landing";
import { PhoneMock } from "@/components/marketing/mock";
import { Footer } from "@/components/marketing/Footer";
import { Scene, type Grade, type SceneId } from "@/components/scenes";
import { ButtonLink } from "@/components/ui";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import { VIBE_PRESETS } from "@/engine/presets";
import { CAPTION_STYLE_IDS, VIBES, type Vibe } from "@/engine/types";

export const metadata: Metadata = { title: "Styles", description: "Seven editing styles and twelve caption fonts. Pick one, or let KivoEdit choose from your footage." };

const PACE: Record<Vibe, string> = { hype: "Very fast", fitness: "Very fast", funny: "Snappy", vlog: "Relaxed", aesthetic: "Slow", cinematic: "Slow", talking: "Follows speech" };
const LOOK: Record<Vibe, { scene: SceneId; grade: Grade; words: string[]; letterbox?: boolean }> = {
  hype: { scene: "street", grade: "hype", words: ["send", "it", "no", "fear"] },
  fitness: { scene: "gym", grade: "hype", words: ["one", "more", "rep", "let's", "go"] },
  talking: { scene: "podcast", grade: "vlog", words: ["the", "best", "advice", "I", "ever", "got"] },
  vlog: { scene: "studio", grade: "vlog", words: ["okay", "storytime", "this", "is", "wild"] },
  aesthetic: { scene: "beach", grade: "aesthetic", words: ["slow", "mornings", "by", "the", "sea"] },
  cinematic: { scene: "sunset", grade: "cinematic", words: ["golden", "hour", "never", "gets", "old"], letterbox: true },
  funny: { scene: "city", grade: "vlog", words: ["she", "did", "NOT", "just", "say", "that"] },
};
const TILE_SCENE: SceneId[] = ["podcast", "studio", "beach", "kitchen", "city", "sunset", "street", "gym", "city", "studio", "beach", "podcast"];
const login = (next: string) => `/login?next=${encodeURIComponent(next)}`;

export default function StylesPage() {
  return (
    <>
      <div className="relative isolate overflow-hidden">
        <TopLight />
        <div className="mx-auto max-w-6xl px-5 pb-28 pt-16 sm:pt-24">
        <PageHero
          eyebrow="Styles"
          title={
            <>
              Pick a style. Or let KivoEdit <span className="accent">pick.</span>
            </>
          }
          sub="A style sets the pacing, the moves, the captions and the music. You can still change anything afterwards by chatting."
        />

        <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {VIBES.map((v) => {
            const p = VIBE_PRESETS[v];
            const look = LOOK[v];
            return (
              <div key={v} data-reveal className="card card-hover group flex gap-4 p-3.5">
                <PhoneMock scene={look.scene} grade={look.grade} caption={p.defaultCaption} words={look.words} letterbox={look.letterbox} progress={false} className="w-28 shrink-0" />
                <div className="flex min-w-0 flex-col py-1">
                  <p className="text-xl font-semibold tracking-[-0.02em] text-snow">{p.label}</p>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-fog">{p.description}</p>
                  <dl className="mt-3 space-y-1 text-xs text-snow/85">
                    {[
                      ["Pace", PACE[v]],
                      ["Captions", CAPTION_STYLES[p.defaultCaption].label],
                      ["Speech", p.keepSpeech ? "Kept clear" : "Music first"],
                    ].map(([k, val]) => (
                      <div key={k} className="flex gap-2">
                        <dt className="w-16 text-faint">{k}</dt>
                        <dd>{val}</dd>
                      </div>
                    ))}
                  </dl>
                  <ButtonLink href={login(`/app?style=${v}`)} size="sm" variant="outline-dark" className="mt-auto w-fit">
                    Use {p.label}
                  </ButtonLink>
                </div>
              </div>
            );
          })}
        </div>

        <h2 className="mt-28 text-[clamp(34px,4.6vw,58px)] font-medium tracking-[-0.035em] text-snow">
          12 caption <span className="accent">fonts.</span>
        </h2>
        <p className="mt-3 max-w-xl text-fog">Word-by-word highlighting in the language you speak. Every look uses the exact font file the export uses.</p>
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
                <p className="truncate text-xs text-faint">{CAPTION_STYLES[id].family ?? "Serif"}</p>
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
