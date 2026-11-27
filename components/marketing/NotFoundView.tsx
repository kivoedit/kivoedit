"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "../art";
import { IconArrowRight, IconMenu, IconX } from "../icons";
import { cx } from "../ui";
import { ShowcaseVideo } from "./media";
import { clipById } from "./showcase-data";

// The same links as the site header, so a lost visitor sees the menu they know.
const LINKS: Array<[string, string]> = [
  ["/#reviews", "Reviews"],
  ["/#videos", "Videos"],
  ["/#how", "How it works"],
  ["/pricing", "Pricing"],
  ["/faq", "FAQ"],
];

const EASE = "ease-[cubic-bezier(0.16,1,0.3,1)]";

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2" aria-label="KivoEdit home">
      <span className="grid size-8 place-items-center rounded-full border border-edge bg-white sm:size-9">
        <LogoMark className="size-[72%]" />
      </span>
      <span className="ml-0.5 text-lg font-bold tracking-[-0.03em] text-snow sm:text-xl">KivoEdit</span>
    </Link>
  );
}

const Back = ({ className }: { className?: string }) => <IconArrowRight className={cx("rotate-180", className)} />;

/**
 * The 404, in the site's clean light look: one viewport on the soft grey surface, a giant faint "404" stretched to the
 * window (scaleX 1.15, scaleY measured from the window height × 1.4) with a soft oval over it, masked away towards the
 * bottom; a real KivoEdit edit where the oval is; pill links; and a menu panel that slides in from the right with its
 * items rising one after another and "Back to Home" fading in last.
 */
export function NotFoundView() {
  const text = useRef<HTMLSpanElement>(null);
  const [scaleY, setScaleY] = useState(1);
  const [open, setOpen] = useState(false);
  const clip = clipById("skate");

  useEffect(() => {
    const measure = () => {
      const h = text.current?.offsetHeight;
      if (h) setScaleY(window.innerHeight / h);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-surface">
      {/* Background "404" and the oval, 80%, fading out at the bottom. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-80 [mask-image:linear-gradient(to_bottom,black_40%,transparent_95%)] [-webkit-mask-image:linear-gradient(to_bottom,black_40%,transparent_95%)]">
        <div className="absolute inset-0 flex items-center justify-center">
          <span
            ref={text}
            className="select-none whitespace-nowrap text-[clamp(200px,48vw,800px)] font-black leading-none tracking-tighter text-night-5"
            style={{ transform: `scale(1.15, ${scaleY * 1.4})` }}
          >
            404
          </span>
          <span className="absolute h-[22vh] w-[clamp(120px,20vw,400px)] rounded-full bg-surface sm:h-[26vh] md:h-[50vh]" style={{ transform: `scaleY(${scaleY})`, transformOrigin: "center" }} />
        </div>
      </div>

      <nav className="relative z-20 flex items-center justify-between px-4 py-4 sm:px-6 sm:py-5 md:px-12" aria-label="Main">
        <Brand />
        <div className="hidden gap-1 md:flex">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} className="rounded-full border border-edge bg-white px-4 py-1.5 text-sm font-medium text-snow transition-colors hover:bg-surface">
              {label}
            </Link>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="nf-menu"
          className="flex items-center gap-2 rounded-full border border-edge bg-white px-4 py-2 text-snow transition-colors hover:bg-surface sm:px-5 sm:py-2.5"
        >
          <IconMenu className="size-4" />
          <span className="hidden text-sm font-medium sm:inline">Menu</span>
        </button>
      </nav>

      {/* A real KivoEdit edit where the hole of the oval sits. */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center" style={{ marginTop: "calc(-6vh - 40px)" }}>
        <div className="flex h-[85vh] w-[120vw] items-center justify-center sm:h-[70vh] sm:w-[70vw] md:h-[78vh] md:w-[62vw]">
          {clip && (
            <div className="relative aspect-[9/16] h-[54%] overflow-hidden rounded-[22px] border-[5px] border-white shadow-[0_30px_60px_-30px_rgb(12_12_12/0.45)] sm:h-[66%]">
              <ShowcaseVideo clip={clip} />
            </div>
          )}
        </div>
      </div>

      <main className="relative z-30 mt-auto flex flex-col items-center px-4 pb-8 text-center sm:pb-16">
        <h1 className="mb-3 text-lg font-semibold text-snow sm:mb-4 sm:text-xl md:text-2xl">Oops, this shot got cut.</h1>
        <Link
          href="/"
          className="btn btn-primary btn-lg"
        >
          <Back className="size-4 sm:size-5" /> Back to Home
        </Link>
      </main>

      {/* Ref 06's menu: a blurred backdrop and a panel sliding in from the right. */}
      <div id="nf-menu" className={cx("fixed inset-0 z-50 transition-[visibility] duration-500", open ? "visible" : "invisible")} aria-hidden={!open}>
        <div onClick={() => setOpen(false)} className={cx("absolute inset-0 bg-white/60 backdrop-blur-sm transition-opacity duration-500", open ? "opacity-100" : "opacity-0")} />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className={cx("absolute right-0 top-0 h-full w-full border-l border-edge bg-white transition-transform duration-500 sm:w-[380px]", EASE, open ? "translate-x-0" : "translate-x-full")}
        >
          <div className="flex items-center justify-between px-6 py-5">
            <Brand />
            <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="flex size-10 items-center justify-center rounded-full bg-surface text-snow hover:bg-night-4">
              <IconX className="size-5" />
            </button>
          </div>
          <div className="flex flex-col gap-2 px-6 pt-4">
            {LINKS.map(([href, label], i) => (
              <Link
                key={href}
                href={href}
                tabIndex={open ? 0 : -1}
                onClick={() => setOpen(false)}
                className={cx("rounded-2xl bg-surface px-6 py-4 text-lg font-semibold text-snow transition-all duration-300 hover:bg-night-4", open ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0")}
                style={{ transitionDelay: open ? `${150 + i * 60}ms` : "0ms" }}
              >
                {label}
              </Link>
            ))}
          </div>
          <div className={cx("absolute inset-x-0 bottom-0 p-6 transition-opacity duration-500", open ? "opacity-100 delay-[450ms]" : "opacity-0")}>
            <Link href="/" tabIndex={open ? 0 : -1} className="btn btn-primary btn-lg w-full">
              <Back className="size-5" /> Back to Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
