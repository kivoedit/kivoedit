import type { Metadata } from "next";
import Link from "next/link";
import { STYLE_BUDDIES } from "@/components/brand/buddy-art";
import { CREW_EMOJI } from "@/components/brand/crew";
import { Kivo } from "@/components/brand/Kivo";
import type { KivoMood } from "@/components/brand/kivo-art";
import { Stitched } from "@/components/brand/Stitch";
import { IconArrowRight } from "@/components/icons";
import { Footer } from "@/components/marketing/Footer";
import { clipById } from "@/components/marketing/showcase-data";
import { CrewCta, d, SectionHead, SiteHero } from "@/components/site/PageKit";
import { StyleStage, type StageLook } from "@/components/site/StyleStage";
import { PRO_STYLES } from "@/lib/styles";

export const metadata: Metadata = {
  title: "Styles",
  description: "Designed looks for your videos, each with its own AI editing skill and its own knitted friend: Headline, Chrome, Gilded, Pulse, Glass, Velvet, Notebook, Poster and Archive.",
};

const login = (next: string) => `/login?next=${encodeURIComponent(next)}`;
const WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
const word = (n: number) => WORDS[n] ?? String(n);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const words = (s: string) => new Set(s.toLowerCase().match(/[a-z]+/g) ?? []);
/** Two lines that say nearly the same thing (most of their words shared). */
function similar(a: string, b: string) {
  const x = words(a);
  const y = words(b);
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / Math.min(x.size, y.size) > 0.75;
}

/** How a style becomes your video, each step done by the crew member whose job it is (components/brand/crew.ts). */
const HOW: Array<{ who: "kivo" | "hue" | "snip"; mood: KivoMood; title: string; text: string }> = [
  { who: "kivo", mood: "listen", title: "Kivo watches your footage", text: "Every word you say, with its timing, and the moments worth keeping." },
  { who: "hue", mood: "paint", title: "Your friend designs the look", text: "Type, graphics and colour in the style you picked, landing on your key words as you say them." },
  { who: "snip", mood: "snip", title: "The crew finishes the edit", text: "Pauses and filler words cut, captions timed, music and sound set. Then change anything by chatting." },
];

/**
 * Styles: meet the knitted friend behind each designed look (lib/styles.ts PRO_STYLES), with its real KivoEdit edit.
 * The hero's cast stands along the bottom of the panel; the stage below lets you pick one and see it play.
 */
export default function StylesPage() {
  const looks: StageLook[] = PRO_STYLES.map(({ buddy, f }) => {
    const b = STYLE_BUDDIES[buddy];
    const clip = f.clip ? clipById(f.clip) : null;
    const facts: Array<[string, string]> = [
      ["Made for", f.category === "creator" ? "Someone talking to camera" : "No one on screen"],
      ["Captions", f.captionNote ?? "In the look"],
      ...(f.musicMood ? ([["Music", `${cap(f.musicMood)}, with sound effects`]] as Array<[string, string]>) : []),
      ["AI skill", `Its own ${f.label} editing skill`],
    ];
    return {
      id: buddy,
      name: b.name,
      emoji: CREW_EMOJI[buddy],
      style: f.label,
      does: b.does,
      // The look in plain words, unless it only repeats what the friend does ("Bold puts one giant word...").
      blurb: similar(f.blurb, b.does) ? "" : f.blurb,
      facts,
      clip: clip ? { src: clip.src, poster: clip.poster } : null,
      href: login(`/app?format=${f.id}`),
    };
  });
  const n = word(looks.length);
  return (
    <div className="overflow-x-clip">
      <SiteHero
        id="styles-h"
        eyebrow="Styles"
        inner="pb-28 sm:pb-52"
        title={
          <>
            {n} looks. {n} <Stitched delay={650}>friends.</Stitched>
          </>
        }
        sub="Every style is a designed look with its own AI editing skill, and a knitted friend who brings it to your video. Say hello, then pick one when you make a video."
        art={
          <div aria-hidden className="styles-cast">
            {looks.map((l, k) => (
              <span key={l.id} className="styles-cast-m kivo-enter" style={d(300 + k * 70)}>
                <Kivo character={l.id} size="clamp(36px, 8.6vw, 92px)" still nap={false} />
              </span>
            ))}
          </div>
        }
      >
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a href="#meet" className="btn btn-primary btn-lg w-full sm:w-auto">
            Meet the friends <IconArrowRight className="size-4 rotate-90" />
          </a>
          <Link href="/templates" className="btn btn-white btn-lg w-full sm:w-auto">
            Browse templates
          </Link>
        </div>
      </SiteHero>

      <section id="meet" aria-labelledby="meet-h" className="px-3 pt-24 sm:px-6 sm:pt-28">
        <SectionHead id="meet-h" eyebrow="Pick a friend" title="See each look on a real edit" sub="Every clip is a real KivoEdit export of free stock footage, made in that style." className="mb-10 px-2" />
        <div data-reveal className="mx-auto max-w-[1180px]">
          <StyleStage looks={looks} />
        </div>
      </section>

      <section aria-labelledby="how-h" className="px-5 pt-28 sm:px-6">
        <SectionHead id="how-h" eyebrow="How a style works" title="A look, then the whole crew" className="mb-12" />
        <ol className="mx-auto grid max-w-[1100px] gap-4 md:grid-cols-3">
          {HOW.map((s, k) => (
            <li key={s.title} data-reveal style={d(k * 90)} className="how-card">
              <span className="how-num" aria-hidden>
                {k + 1}
              </span>
              <Kivo character={s.who} mood={s.mood} size={92} still nap={false} />
              <h3 className="mt-4 font-display text-[22px] font-bold leading-tight tracking-[-0.03em] text-snow">{s.title}</h3>
              <p className="mt-2 text-[15.5px] leading-[1.6] text-fog">{s.text}</p>
            </li>
          ))}
        </ol>
        <p data-reveal className="mx-auto mt-6 max-w-[1100px] text-center text-[14px] text-faint">
          Looks that cut you out of the background take longer to make: often 5 to 15 minutes for a 30-second video.
        </p>
      </section>

      <section aria-labelledby="auto-h" className="px-5 pt-24 sm:px-6">
        <div data-reveal className="auto-card knit mx-auto max-w-[1100px]">
          <Kivo size={128} mood="think" nap={false} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 id="auto-h" className="font-display text-[clamp(26px,3vw,36px)] font-bold leading-tight tracking-[-0.03em] text-snow">
              Can&apos;t choose? Let Kivo pick.
            </h2>
            <p className="mt-2 max-w-xl text-[16px] leading-[1.6] text-fog">Choose “AI decides” and Kivo watches your footage, then picks the style that fits it. You can switch looks afterwards in the editor&apos;s Style tab.</p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto">
            <Link href={login("/app?format=auto")} className="btn btn-white btn-lg w-full sm:w-auto">
              Let Kivo decide <IconArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      <div className="pt-28">
        <CrewCta title="Bring your footage. Pick a friend." sub="Your first video in any style is part of the trial." who="goldie" mood="wave" say="Pick me! Or any of us, really." />
      </div>
      <div className="h-16 sm:h-20" />
      <Footer />
    </div>
  );
}

