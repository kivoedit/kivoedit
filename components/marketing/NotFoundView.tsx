"use client";
import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { TRIAL_CTA, TRIAL_HREF } from "@/lib/plans";
import { LogoMark } from "../art";
import { Kivo } from "../brand/Kivo";
import type { KivoMood } from "../brand/kivo-art";
import { Stitched } from "../brand/Stitch";
import { IconArrowRight } from "../icons";
import { clipById } from "./showcase-data";

/** Where a lost visitor most likely meant to go (the home page's sections and the site's pages). */
const LINKS: Array<[string, string, string]> = [
  ["/#crew", "Meet the crew", "Who edits your video"],
  ["/templates", "Templates", "Every look, playing"],
  ["/styles", "Styles", "A friend for every look"],
  ["/pricing", "Pricing", "The $1 trial and plans"],
  ["/faq", "FAQ", "Answers in plain words"],
];

/** The timeline's shots: real KivoEdit edits, with one slot missing in the middle (the page that got cut). */
const SHOTS = ["look-chrome", "look-headline", null, "look-poster", "look-gilded"];

/**
 * The 404: a timeline with one shot cut out of it. The playhead runs along the clips and stops at the gap, where Kivo
 * stands (startled, then waving), above "Oops, this shot got cut." Home is the big button; the site's main pages are
 * right under it. Only transform and opacity move, once, and the lite tier and reduced motion hold it still.
 */
export function NotFoundView() {
  const [mood, setMood] = useState<KivoMood>("oops");
  useEffect(() => {
    const t = window.setTimeout(() => setMood("wave"), 1600);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className="flex min-h-dvh flex-col bg-white text-snow">
      <header className="flex items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2" aria-label="KivoEdit home">
          <LogoMark className="size-8" />
          <span className="text-[20px] font-extrabold tracking-[-0.04em] text-snow">KivoEdit</span>
        </Link>
        <Link href={TRIAL_HREF} className="if-out btn btn-primary btn-sm h-11 px-5">
          {TRIAL_CTA}
        </Link>
        <Link href="/app" className="if-in btn btn-primary btn-sm h-11 px-5">
          Open KivoEdit <IconArrowRight className="size-4" />
        </Link>
      </header>

      <main className="flex flex-1 flex-col px-3 pb-3 sm:px-4 sm:pb-4">
        <div className="nf-panel knit">
          <span aria-hidden className="nf-404">
            404
          </span>

          <div className="nf-kivo">
            <Kivo mood={mood} nap={false} eager size="clamp(110px, 18vh, 170px)" label="Kivo, the KivoEdit mascot, looking for the missing page" />
          </div>
          <div aria-hidden className="nf-strip">
            {SHOTS.map((id, k) => {
              const clip = id ? clipById(id) : null;
              return id ? (
                <span key={k} className="nf-shot" style={{ "--k": k } as CSSProperties}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a 40 KB poster still */}
                  {clip && <img src={clip.poster} alt="" width={540} height={960} decoding="async" />}
                </span>
              ) : (
                <span key={k} className="nf-gap">
                  <span className="nf-scissors">✂</span>
                </span>
              );
            })}
            <span className="nf-playhead" />
          </div>

          <h1 className="relative mt-4 text-center font-display text-[clamp(34px,5.4vw,64px)] font-extrabold leading-[1.02] tracking-[-0.04em] text-snow">
            Oops, this shot got <Stitched delay={900}>cut.</Stitched>
          </h1>
          <p className="relative mx-auto mt-4 max-w-[30rem] text-center text-[16.5px] leading-[1.6] text-fog sm:text-[18px]">
            The page you&apos;re after isn&apos;t in this edit. The link may be old, or have a typo in it.
          </p>
          <div className="relative mt-7 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
            <Link href="/" className="btn btn-primary btn-lg w-full sm:w-auto">
              <IconArrowRight className="size-4 rotate-180" /> Back to home
            </Link>
            <Link href="/templates" className="btn btn-white btn-lg w-full sm:w-auto">
              Browse templates
            </Link>
          </div>

          <nav aria-label="Popular pages" className="relative mt-10 w-full max-w-[880px]">
            <ul className="nf-links">
              {LINKS.map(([href, label, sub]) => (
                <li key={href}>
                  <Link href={href} className="nf-link group">
                    <span className="min-w-0">
                      <span className="block text-[15px] font-semibold text-snow">{label}</span>
                      <span className="block text-[12.5px] leading-snug text-faint">{sub}</span>
                    </span>
                    <IconArrowRight aria-hidden className="size-4 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-volt" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </main>
    </div>
  );
}
