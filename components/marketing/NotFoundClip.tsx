import Link from "next/link";
import { Kivo } from "../brand/Kivo";
import { IconArrowRight } from "../icons";
import { CaptionWords } from "./Signature";

/** The track under the 404: clips either side and a gap where this page should be. */
const TRACK = [
  { w: 18, c: "#3461d1" },
  { w: 12, c: "#ff1461" },
  { w: 22, c: null },
  { w: 16, c: "#7c4dff" },
  { w: 14, c: "#18a874" },
  { w: 18, c: "#ff8a3d" },
];

/** The 404 in the site's signature: the page is a clip missing from the timeline, and Kivo can't find it either. */
export function NotFoundClip() {
  return (
    <section aria-labelledby="nf-h" className="relative isolate overflow-hidden px-5 pb-24 pt-12 sm:pt-16">
      <div aria-hidden className="hero-blob hero-blob-a" />
      <div aria-hidden className="hero-blob hero-blob-b" />
      <div className="viewfinder relative mx-auto max-w-[900px] px-6 pb-10 pt-12 text-center sm:px-12 sm:pt-16">
        <span aria-hidden className="vf-c vf-tl" />
        <span aria-hidden className="vf-c vf-tr" />
        <span aria-hidden className="vf-c vf-bl" />
        <span aria-hidden className="vf-c vf-br" />
        <p className="anim-up-10 inline-flex items-center gap-2 rounded-full bg-deep py-1.5 pl-2.5 pr-3.5 text-[12px] font-bold text-white">
          <span aria-hidden className="size-2 rounded-full bg-hot" />
          <span className="font-mono tabular-nums text-white/70">00:04:04</span> Error 404 · Clip missing
        </p>
        <h1 id="nf-h" className="anim-up-20 mx-auto mt-6 max-w-[12em] text-[clamp(38px,6vw,68px)] font-semibold leading-[1.04] tracking-[-0.045em] text-snow [--d:100ms]">
          <CaptionWords text="This clip isn't on the timeline" />
        </h1>
        <p className="anim-up-20 mx-auto mt-5 max-w-[28rem] text-[17px] leading-relaxed text-fog [--d:200ms]">
          The link may be old, or the page moved. Everything else is right where you left it.
        </p>
        <div aria-hidden className="mx-auto mt-10 flex h-12 max-w-[620px] items-stretch gap-1.5 rounded-[14px] bg-deep p-1.5">
          {TRACK.map((t, i) =>
            t.c ? (
              <span key={i} className="rounded-[8px]" style={{ flex: t.w, background: t.c }} />
            ) : (
              <span key={i} className="grid place-items-center rounded-[8px] border-2 border-dashed border-white/40 text-[11px] font-bold text-white/70" style={{ flex: t.w }}>
                ?
              </span>
            ),
          )}
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-2.5">
          <Link href="/" className="pill pill-ink pill-lg">
            Go home <IconArrowRight className="size-4" />
          </Link>
          <Link href="/templates" className="pill pill-white pill-lg">
            See the styles
          </Link>
        </div>
        <div className="mt-10 flex items-end justify-center gap-[clamp(4px,1.6vw,14px)]" aria-hidden>
          <Kivo character="snip" mood="think" size="clamp(56px, 11vw, 92px)" />
          <Kivo character="kivo" mood="oops" size="clamp(88px, 17vw, 140px)" nap={false} />
          <Kivo character="cap" mood="think" size="clamp(56px, 11vw, 92px)" />
        </div>
      </div>
    </section>
  );
}
