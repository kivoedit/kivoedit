import { Kivo } from "../brand/Kivo";
import type { KivoCharacter, KivoMood } from "../brand/kivo-art";
import { BeforeAfter } from "./BeforeAfter";
import { SectionHead } from "./SectionHead";
import { clipById } from "../marketing/showcase-data";

const STEPS: Array<{ n: string; title: string; text: string; who: Array<[KivoCharacter, KivoMood]>; tint: string }> = [
  { n: "1", title: "Drop in your clips", text: "Upload from your phone or paste a link. Long rambles and lots of takes are fine.", who: [["kivo", "listen"]], tint: "#eaf3ff" },
  { n: "2", title: "Kivo edits", text: "It cuts the pauses and the bad takes, writes captions, picks music and sound effects, and adds the look you chose.", who: [["snip", "snip"], ["hue", "paint"]], tint: "#fff1ea" },
  { n: "3", title: "Change anything, then post", text: "Ask for changes in chat or fix things by hand on the timeline. Download it and post.", who: [["cap", "cheer"]], tint: "#fff7dc" },
];

/** Raw clip against the edit, then the three steps, each with the crew member doing it. */
export function HowItWorks() {
  const raw = clipById("raw-gym");
  const edit = clipById("gym");
  return (
    <section id="how" aria-labelledby="how-h" className="scroll-mt-24 px-3 py-6 sm:px-5">
      <div className="rise-in mx-auto max-w-[1240px] rounded-[36px] bg-[linear-gradient(160deg,#f4f7ff_0%,#fdf3f7_100%)] px-5 py-20 sm:rounded-[44px] sm:px-10 sm:py-24">
        <div className="grid items-center gap-14 lg:grid-cols-[1fr_auto] lg:gap-20">
          <div>
            <SectionHead id="how-h" align="left" eyebrow="✂️ How it works" title="Raw clip in. Ready to post out." sub="Real footage, really edited: tap Before to see the raw clips KivoEdit started from. You bring the footage; Kivo does the editing." />
            <ol className="mt-10 grid gap-3">
              {STEPS.map((s) => (
                <li key={s.n} className="grid grid-cols-[60px_1fr] items-center gap-x-4 gap-y-2 rounded-[24px] bg-white p-4 pr-5 shadow-[0_1px_2px_rgb(12_12_12/0.05)] transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-18px_rgb(21_26_58/0.3)] sm:grid-cols-[76px_1fr] sm:gap-x-5">
                  <span className="flex size-[60px] items-end justify-center gap-0.5 overflow-hidden rounded-[18px] pb-1 sm:row-span-2 sm:size-[76px] sm:rounded-[20px]" style={{ background: s.tint }}>
                    {s.who.map(([c, m]) => (
                      <Kivo key={c} character={c} mood={m} size={s.who.length > 1 ? "46%" : "72%"} nap={false} />
                    ))}
                  </span>
                  <span className="flex items-center gap-2 sm:self-end">
                    <span className="tag tag-ink">{s.n}</span>
                    <span className="font-display text-[19px] font-extrabold leading-tight tracking-[-0.02em] text-ink sm:text-[20px]">{s.title}</span>
                  </span>
                  <span className="col-span-2 text-[14.5px] leading-relaxed text-fog sm:col-span-1 sm:col-start-2 sm:self-start">{s.text}</span>
                </li>
              ))}
            </ol>
          </div>
          {raw && edit && <BeforeAfter before={raw} after={edit} />}
        </div>
      </div>
    </section>
  );
}
