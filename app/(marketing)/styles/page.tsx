import type { Metadata } from "next";
import { Eyebrow } from "@/components/marketing/Landing";
import { Reel } from "@/components/marketing/media";
import { ButtonLink } from "@/components/ui";
import { IconArrowRight } from "@/components/icons";
import { CAPTION_STYLES } from "@/engine/captionStyles";
import { VIBE_PRESETS } from "@/engine/presets";
import { CAPTION_STYLE_IDS, VIBES, type Vibe } from "@/engine/types";
import { clip } from "@/lib/showcase";

export const metadata: Metadata = { title: "Styles", description: "Seven editing styles and six caption looks. Pick one, or let Volt choose from your footage." };

const PACE: Record<string, string> = { hype: "Very fast", fitness: "Very fast", funny: "Snappy", vlog: "Relaxed", aesthetic: "Slow", cinematic: "Slow", talking: "Follows speech" };
const CLIP: Record<Vibe, string> = { hype: "skate", fitness: "fitness2", talking: "podcast", vlog: "talk2", aesthetic: "beach", cinematic: "mountain", funny: "friends" };
const CAPTION_CLIP = ["talk1", "podcast", "beach", "friends", "skate", "mountain"];
const login = (next: string) => `/login?next=${encodeURIComponent(next)}`;

export default function StylesPage() {
  return (
    <div className="spotlight">
      <div className="mx-auto max-w-6xl px-5 pb-28 pt-40">
        <Eyebrow>Styles</Eyebrow>
        <h1 className="mt-5 max-w-3xl text-[clamp(44px,7vw,88px)] font-semibold leading-[0.92] tracking-[-0.045em]">
          Pick a style. <em className="font-serif font-normal italic text-volt">Or let Volt pick.</em>
        </h1>
        <p className="mt-6 max-w-xl text-[17px] text-snow/65">Each style sets the pacing, the moves, the captions and the music mood. You can still change anything afterwards by chatting.</p>
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {VIBES.map((v) => {
            const p = VIBE_PRESETS[v];
            return (
              <div key={v} className="group flex gap-5 rounded-[26px] border border-white/[0.08] bg-white/[0.02] p-4 transition hover:border-volt/30">
                <Reel clip={{ ...clip(CLIP[v]), vibe: v, caption: p.defaultCaption }} className="aspect-[9/16] w-32 shrink-0 rounded-2xl ring-1 ring-white/10" captionSize={0.5} />
                <div className="flex min-w-0 flex-col py-1">
                  <p className="text-2xl font-semibold tracking-tight text-snow">{p.label}</p>
                  <p className="mt-2 text-sm text-fog">{p.description}</p>
                  <dl className="mt-4 space-y-1 text-xs text-snow/80">
                    <div className="flex gap-2">
                      <dt className="w-16 text-fog">Pace</dt>
                      <dd>{PACE[v]}</dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-16 text-fog">Captions</dt>
                      <dd>{CAPTION_STYLES[p.defaultCaption].label}</dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-16 text-fog">Speech</dt>
                      <dd>{p.keepSpeech ? "Kept clear" : "Music first"}</dd>
                    </div>
                  </dl>
                  <ButtonLink href={login(`/app?style=${v}`)} size="sm" variant="outline-dark" className="mt-auto w-fit group-hover:border-volt group-hover:bg-volt group-hover:text-ink">
                    Use {p.label}
                  </ButtonLink>
                </div>
              </div>
            );
          })}
        </div>
        <h2 className="mt-28 text-4xl font-semibold tracking-tight sm:text-5xl">Caption looks</h2>
        <p className="mt-3 text-snow/65">Word-by-word highlighting, in the language you speak.</p>
        <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3">
          {CAPTION_STYLE_IDS.map((id, i) => (
            <div key={id} className="overflow-hidden rounded-[22px] border border-white/[0.08] bg-white/[0.02]">
              <Reel clip={{ ...clip(CAPTION_CLIP[i]!), caption: id }} className="aspect-[4/5] w-full" captionSize={1.1} />
              <p className="px-4 py-3 text-sm font-medium text-snow">{CAPTION_STYLES[id].label}</p>
            </div>
          ))}
        </div>
        <div className="mt-20 text-center">
          <ButtonLink href={login("/app")} size="lg" className="h-14 px-8 text-base">
            Try it on your footage <IconArrowRight className="size-4" />
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
