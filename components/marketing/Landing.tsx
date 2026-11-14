import Link from "next/link";
import type { ReactNode } from "react";
import { VIBE_PRESETS } from "@/engine/presets";
import type { Vibe } from "@/engine/types";
import { PLANS } from "@/lib/plans";
import { clip, CLIPS } from "@/lib/showcase";
import { IconArrowRight, IconChat, IconCheck, IconFilm, IconLink, IconSpark, IconTerminal, IconWave } from "../icons";
import { ButtonLink, cx } from "../ui";
import { HeroComposer } from "./HeroComposer";
import { BeforeAfter, ChatDemo, Reel, StyleCard, VideoWall } from "./media";

const login = (next: string) => `/login?next=${encodeURIComponent(next)}`;

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cx("inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-volt", className)}>
      <span className="h-px w-6 bg-volt/60" />
      {children}
    </p>
  );
}

export function H2({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cx("text-[clamp(38px,5.2vw,68px)] font-semibold leading-[0.95] tracking-[-0.04em] text-snow [&_em]:font-serif [&_em]:font-normal [&_em]:italic [&_em]:tracking-[-0.02em] [&_em]:text-volt", className)}>{children}</h2>;
}

/* ---------------- Hero ---------------- */

export function Hero({ signedIn }: { signedIn: boolean }) {
  const ids = [
    ["talk1", "beach", "fitness1", "coffee"],
    ["skate", "podcast", "fashion", "dog"],
    ["dance", "mountain", "cooking", "talk2"],
    ["fitness2", "makeup", "friends", "citynight"],
    ["beach", "car", "skate", "podcast"],
    ["coffee", "talk2", "dance", "fitness1"],
    ["mountain", "friends", "makeup", "talk1"],
  ];
  const columns = ids.map((col) => col.map(clip));
  return (
    <section className="relative isolate min-h-[100svh] overflow-hidden bg-night">
      <VideoWall columns={columns} />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_42%,rgb(10_11_9/0.95),rgb(10_11_9/0.78)_55%,rgb(10_11_9/0.3)_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-b from-transparent to-night" />
      <div className="relative z-10 mx-auto max-w-5xl px-5 pb-24 pt-32 text-center sm:pt-40">
        <Link href="/#connect" className="inline-flex animate-rise items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] py-1 pl-1 pr-3 text-xs text-snow/80 backdrop-blur transition hover:border-volt/40">
          <span className="rounded-full bg-volt px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink">New</span>
          Edit from Claude, Cursor &amp; ChatGPT
          <IconArrowRight className="size-3" />
        </Link>
        <h1 className="mx-auto mt-7 max-w-4xl animate-rise text-[clamp(46px,8.4vw,112px)] font-semibold leading-[0.9] tracking-[-0.05em] text-snow [animation-delay:60ms]">
          Raw clips in.
          <br />
          <span className="text-shine pr-2 font-serif font-normal italic tracking-[-0.03em]">Scroll-stopping</span> edits out.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl animate-rise text-[17px] leading-relaxed text-snow/70 [animation-delay:120ms] sm:text-lg">
          Drop your footage, say how you want it. Volt cuts, captions, adds motion graphics and syncs it all to the beat — in about two minutes. Then change anything by chatting.
        </p>
        <div className="mt-9 animate-rise [animation-delay:180ms]">
          <HeroComposer signedIn={signedIn} />
        </div>
        <ul className="mt-7 flex animate-rise flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] text-snow/60 [animation-delay:240ms]">
          {["2 free videos — no card", "Captions in your language", "1080p, no watermark on paid plans"].map((t) => (
            <li key={t} className="inline-flex items-center gap-1.5">
              <IconCheck className="size-3.5 text-volt" /> {t}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------------- Platforms ---------------- */

export function Platforms() {
  const items = ["TikTok", "Instagram Reels", "YouTube Shorts", "YouTube", "LinkedIn", "Snapchat Spotlight"];
  return (
    <section className="border-y border-white/[0.06] bg-night">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-10 gap-y-3 px-5 py-7 text-[15px] font-medium text-snow/35 sm:justify-between">
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-fog">Ready to post on</span>
        {items.map((i) => (
          <span key={i} className="tracking-tight transition hover:text-snow/80">
            {i}
          </span>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Before / after ---------------- */

export function Transformation() {
  const did = [
    { icon: IconWave, t: "Cut 14 pauses and “um”s", d: "Sentences stay whole — never cut mid-word." },
    { icon: IconFilm, t: "Punch-in zooms", d: "Hide the jump cuts and keep the energy up." },
    { icon: IconChat, t: "Word-by-word captions", d: "Big, readable, highlighted as you speak." },
    { icon: IconSpark, t: "A hook in the first second", d: "Motion graphics that match what you say." },
  ];
  return (
    <section className="relative overflow-hidden bg-night">
      <div className="spotlight pointer-events-none absolute inset-0" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 py-28 lg:grid-cols-[1fr_380px]">
        <div>
          <Eyebrow>Before / after</Eyebrow>
          <H2 className="mt-5">
            Same clip.
            <br />
            <em>Two minutes later.</em>
          </H2>
          <p className="mt-6 max-w-lg text-[17px] text-snow/65">Drag the slider. On the left, what your phone recorded. On the right, what Volt hands back — without you touching a timeline.</p>
          <div className="mt-10 grid grid-cols-2 gap-3">
            {did.map(({ icon: Icon, t, d }) => (
              <div key={t} className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4 transition hover:border-volt/30 hover:bg-volt/[0.04]">
                <Icon className="size-5 text-volt" />
                <p className="mt-3 font-medium text-snow">{t}</p>
                <p className="mt-1 text-sm text-fog">{d}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-[360px]">
          <div className="absolute -inset-10 rounded-full bg-volt/15 blur-3xl" />
          <div className="relative rounded-[38px] border-[6px] border-[#1b1d18] bg-black p-0 shadow-[0_50px_120px_-40px_rgb(0_0_0/1)]">
            <BeforeAfter clip={clip("talk1")} />
          </div>
          <p className="mt-4 text-center text-xs text-fog">← drag to compare →</p>
        </div>
      </div>
    </section>
  );
}

/* ---------------- How it works ---------------- */

export function HowItWorks() {
  const thumbs = [clip("beach"), clip("coffee"), clip("mountain")];
  return (
    <section id="how" className="grid-night relative scroll-mt-24 bg-night">
      <div className="mx-auto max-w-6xl px-5 py-28">
        <div className="max-w-2xl">
          <Eyebrow>How it works</Eyebrow>
          <H2 className="mt-5">
            Brief it like an editor. <em>Get it back in minutes.</em>
          </H2>
        </div>
        <div className="mt-14 grid gap-4 lg:grid-cols-3">
          <Step n="01" title="Drop your clips" body="Upload from your phone or paste a Drive, Dropbox or video link. Volt watches every second — faces, moments, speech and the beat.">
            <div className="relative h-full">
              {thumbs.map((c, i) => (
                <div key={c.id} className={cx("absolute w-[30%]", ["left-[8%] top-[8%] -rotate-[9deg]", "left-[35%] top-0 rotate-[4deg]", "left-[61%] top-[12%] -rotate-[2deg]"][i])}>
                  <Reel clip={c} captions={false} className="aspect-[9/16] rounded-xl ring-1 ring-white/15 shadow-2xl" />
                  <span className="absolute -bottom-2 left-1.5 rounded-full bg-volt px-1.5 py-0.5 text-[9px] font-semibold text-ink">✓ analyzed</span>
                </div>
              ))}
              <div className="absolute inset-x-[6%] bottom-[2%] rounded-xl border border-white/10 bg-night-2/95 p-2.5 backdrop-blur">
                <div className="flex justify-between text-[11px]">
                  <span className="font-medium text-snow">IMG_4821.MOV</span>
                  <span className="text-fog">uploading · 68%</span>
                </div>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-[68%] rounded-full bg-volt" />
                </div>
              </div>
            </div>
          </Step>
          <Step n="02" title="Say what you want" body="Plain words, like you'd text an editor. Pick a style or let Volt choose from your footage.">
            <div className="flex h-full flex-col justify-center gap-2.5">
              <div className="ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-snow px-3.5 py-2 text-[13px] text-ink">30s gym reel, big captions, start with the deadlift</div>
              <div className="max-w-[88%] space-y-1 rounded-2xl rounded-bl-md border border-white/10 bg-night-3 px-3.5 py-2 text-[13px] text-snow/85">
                <p>Found 14 strong moments across 9 clips.</p>
                <p className="flex items-center gap-1.5 text-fog">
                  <span className="size-1.5 animate-blink rounded-full bg-volt" /> Cutting on the beat · adding captions…
                </p>
              </div>
              <div className="mt-1 flex items-center gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-[12px] text-fog">
                <span className="flex-1">Tell Volt what to change…</span>
                <span className="flex size-6 items-center justify-center rounded-lg bg-volt text-ink">↑</span>
              </div>
            </div>
          </Step>
          <Step n="03" title="Post everywhere" body="Vertical, square or wide in 1080p. Download, or keep tweaking by chat — every change is a new version.">
            <div className="relative flex h-full items-center justify-center">
              <Reel clip={clip("fitness1")} className="aspect-[9/16] w-[34%] rounded-xl ring-1 ring-white/15" captionSize={0.5} hook progress />
              <div className="absolute right-[6%] top-[10%] flex flex-col gap-1.5">
                {["9:16", "1:1", "16:9"].map((a, i) => (
                  <span key={a} className={cx("rounded-full px-2.5 py-1 text-center font-mono text-[10px]", i === 0 ? "bg-volt text-ink" : "border border-white/10 text-fog")}>
                    {a}
                  </span>
                ))}
              </div>
              <span className="absolute bottom-[4%] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/10 bg-night-2 px-3 py-1 text-[11px] text-snow/80">
                <span className="text-volt">✓ Ready</span> · Download 1080p
              </span>
            </div>
          </Step>
        </div>
      </div>
    </section>
  );
}

function Step({ n, title, body, children }: { n: string; title: string; body: string; children: ReactNode }) {
  return (
    <div className="group overflow-hidden rounded-[28px] border border-white/[0.07] bg-[linear-gradient(180deg,rgb(255_255_255/0.035),rgb(255_255_255/0.01))] p-6 transition hover:border-white/15">
      <div className="flex items-baseline gap-3">
        <span className="font-mono text-sm text-volt">{n}</span>
        <p className="text-2xl font-semibold tracking-tight text-snow">{title}</p>
      </div>
      <div className="my-6 h-60">{children}</div>
      <p className="text-[15px] leading-relaxed text-fog">{body}</p>
    </div>
  );
}

/* ---------------- Styles gallery ---------------- */

const STYLE_CLIP: Record<Vibe, string> = { hype: "skate", fitness: "fitness1", talking: "podcast", vlog: "talk2", aesthetic: "beach", cinematic: "mountain", funny: "friends" };

export function StyleGallery() {
  const vibes = Object.keys(STYLE_CLIP) as Vibe[];
  return (
    <section className="relative overflow-hidden bg-night py-28">
      <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-6 px-5">
        <div className="max-w-2xl">
          <Eyebrow>Styles</Eyebrow>
          <H2 className="mt-5">
            Seven styles. <em>Or let Volt pick.</em>
          </H2>
          <p className="mt-5 max-w-lg text-[17px] text-snow/65">Each style sets the pacing, the moves, the captions and the music mood. Change anything afterwards by chatting.</p>
        </div>
        <ButtonLink href="/styles" variant="outline-dark" size="lg">
          See all styles <IconArrowRight className="size-4" />
        </ButtonLink>
      </div>
      <div className="no-scrollbar mt-14 flex snap-x gap-5 overflow-x-auto px-5 pb-4 [mask-image:linear-gradient(90deg,transparent,black_4%,black_96%,transparent)] sm:px-[max(1.25rem,calc((100vw-72rem)/2+1.25rem))]">
        {vibes.map((v) => (
          <div key={v} className="snap-start">
            <StyleCard clip={{ ...clip(STYLE_CLIP[v]!), vibe: v, caption: VIBE_PRESETS[v].defaultCaption }} href={login(`/app?style=${v}`)} />
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Motion graphics ---------------- */

const MG = [
  { t: "Kinetic hooks", d: "A punchy line pops in word by word in the first second." },
  { t: "Number reveals", d: "Say “10,000 steps” and the number counts up on screen." },
  { t: "Callouts", d: "Labels slide in for places, people and steps — “Day 1 · Bali”." },
  { t: "Impact words", d: "One giant word with a shake at the peak moment." },
  { t: "Lists", d: "Tips and steps appear one by one, numbered." },
  { t: "End cards & progress bar", d: "A follow prompt at the end and a bar that keeps people watching." },
];

export function MotionGraphics() {
  return (
    <section className="relative overflow-hidden bg-[#070806]">
      <div className="pointer-events-none absolute -left-40 top-20 size-[520px] rounded-full bg-volt/10 blur-[120px]" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-16 px-5 py-28 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <Eyebrow>Motion graphics</Eyebrow>
          <H2 className="mt-5">
            Graphics that know <em>the moment.</em>
          </H2>
          <p className="mt-6 max-w-lg text-[17px] text-snow/65">Volt reads what&apos;s said and shown, then designs the graphic for that exact second — not pulled from a template shelf.</p>
          <div className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2">
            {MG.map((m) => (
              <div key={m.t} className="border-t border-white/10 pt-4">
                <p className="font-medium text-snow">{m.t}</p>
                <p className="mt-1 text-sm text-fog">{m.d}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-[330px]">
          <div className="absolute -inset-12 rounded-full bg-volt/15 blur-3xl" />
          <div className="relative rounded-[38px] border-[6px] border-[#1b1d18] bg-black shadow-[0_50px_120px_-40px_rgb(0_0_0/1)]">
            <Reel clip={clip("beach")} captions={false} className="aspect-[9/16] w-full rounded-[32px]" progress videoClassName="[filter:saturate(1.2)_contrast(1.05)]">
              <div className="absolute left-1/2 top-[12%] z-[4] -translate-x-1/2 -rotate-2 whitespace-nowrap bg-volt px-2.5 py-1 text-center text-[15px] font-black uppercase leading-tight text-ink shadow-[0_6px_0_rgb(0_0_0/0.35)]">
                I walked every day
                <br />
                for 30 days
              </div>
              <div className="absolute inset-x-0 top-[38%] z-[4] text-center">
                <div className="countup text-[58px] font-black leading-none text-volt tabular-nums [paint-order:stroke_fill] [-webkit-text-stroke:5px_#000]" />
                <span className="mt-2 inline-block bg-black px-2 py-0.5 text-[12px] font-black uppercase tracking-wide text-white">steps a day</span>
              </div>
              <div className="absolute bottom-[18%] left-4 z-[4] animate-[pop_.6s_both] rounded-lg bg-white px-2.5 py-1 text-[12px] font-bold text-ink shadow-lg [animation-delay:1.2s]">📍 Day 1 · Bali</div>
            </Reel>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Chat editing ---------------- */

export function ChatEditing() {
  return (
    <section className="relative overflow-hidden bg-night">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-28 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <Eyebrow>Edit by chatting</Eyebrow>
          <H2 className="mt-5">
            Don&apos;t like it? <em>Just say so.</em>
          </H2>
          <p className="mt-6 max-w-md text-[17px] text-snow/65">No timeline, no keyframes. Ask for changes in plain words and Volt re-edits — keeping everything you liked. Every change is a new version you can go back to.</p>
          <ul className="mt-8 space-y-3 text-[15px] text-snow/80">
            {["“make it shorter” · “more zooms” · “new music”", "Switch to 1:1 or 16:9 in one tap", "Up to five different takes at once"].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <span className="flex size-6 items-center justify-center rounded-full bg-volt/15">
                  <IconCheck className="size-3.5 text-volt" />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <ChatDemo clip={clip("talk2")} />
      </div>
    </section>
  );
}

/* ---------------- Bring your own AI ---------------- */

export function ConnectAI({ appUrl }: { appUrl: string }) {
  return (
    <section id="connect" className="relative scroll-mt-24 overflow-hidden bg-[#070806]">
      <div className="mx-auto max-w-6xl px-5 py-28">
        <div className="max-w-2xl">
          <Eyebrow>Two ways to drive it</Eyebrow>
          <H2 className="mt-5">
            Chat in Volt, or <em>bring your own AI.</em>
          </H2>
          <p className="mt-6 text-[17px] text-snow/65">Same editor, same results. Use the built-in chat, or connect Claude, Cursor, ChatGPT and any MCP client to make videos from where you already work.</p>
        </div>
        <div className="mt-14 grid gap-4 lg:grid-cols-2">
          <div className="flex flex-col rounded-[28px] border border-white/[0.08] bg-white/[0.025] p-7">
            <div className="flex items-center gap-2.5">
              <span className="flex size-10 items-center justify-center rounded-xl bg-volt text-lg font-black text-ink">V</span>
              <p className="text-lg font-semibold text-snow">Volt AI</p>
              <span className="ml-auto rounded-full bg-volt/15 px-2.5 py-0.5 text-xs text-volt">Built in</span>
            </div>
            <p className="mt-4 text-snow/65">Chat with the editor right inside Volt. Nothing to install — start in seconds.</p>
            <ul className="mt-6 space-y-2.5 text-sm text-snow/85">
              {["Chat edits and one-tap fixes", "Live progress and version history", "Included on every plan"].map((x) => (
                <li key={x} className="flex items-center gap-2.5">
                  <IconCheck className="size-4 text-volt" /> {x}
                </li>
              ))}
            </ul>
            <ButtonLink href={login("/app")} className="mt-8 w-fit" size="lg">
              Start editing <IconArrowRight className="size-4" />
            </ButtonLink>
          </div>
          <div className="glow-border flex flex-col rounded-[28px]">
            <div className="flex h-full flex-col rounded-[28px] bg-[#0c0d0a] p-7">
              <div className="flex items-center gap-2.5">
                <span className="flex size-10 items-center justify-center rounded-xl bg-night-4">
                  <IconTerminal className="size-5 text-volt" />
                </span>
                <p className="text-lg font-semibold text-snow">Your own AI · MCP</p>
              </div>
              <p className="mt-4 text-snow/65">Connect once with a personal key. Then ask your assistant to “turn these clips into a 30-second reel” — it drives Volt for you.</p>
              <div className="mt-6 flex flex-wrap gap-2 text-xs">
                {["Claude", "Claude Code", "Cursor", "ChatGPT", "Any MCP client"].map((c) => (
                  <span key={c} className="rounded-full border border-white/10 px-2.5 py-1 text-snow/75">
                    {c}
                  </span>
                ))}
              </div>
              <pre className="scroll-thin mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-black/60 p-4 font-mono text-[12px] leading-relaxed text-snow/80">
                <span className="text-fog">$</span> claude mcp add --transport http volt {appUrl}/api/mcp \{"\n"}    --header <span className="text-volt">&quot;Authorization: Bearer volt_sk_…&quot;</span>
              </pre>
              <ButtonLink href={login("/app/connections")} variant="snow" className="mt-6 w-fit" size="lg">
                Connect your AI <IconArrowRight className="size-4" />
              </ButtonLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Cost comparison ---------------- */

export function Compare() {
  const perVideo = (PLANS.creator.usd.monthly / PLANS.creator.videos).toFixed(2);
  const cols = [
    { name: "Hire an editor", price: "$30–150", unit: "per short video", time: "1–3 days", points: ["Back-and-forth over revisions", "Wait again for every change", "Costs add up fast at 3+ posts a week"], bad: true },
    { name: "Do it yourself", price: "1–5 hrs", unit: "of your time per video", time: "Every. Single. Time.", points: ["Hunting for the good moments", "Typing captions by hand", "Lining cuts up with the beat"], bad: true },
    { name: "Volt", price: `$${perVideo}`, unit: "per video on Creator", time: "About 2 minutes", points: ["Cuts, captions, graphics and music", `${PLANS.creator.revisionsPerVideo} chat edits included per video`, "Failed edits never count"], bad: false },
  ];
  return (
    <section className="relative overflow-hidden bg-night">
      <div className="spotlight pointer-events-none absolute inset-0" />
      <div className="relative mx-auto max-w-6xl px-5 py-28">
        <div className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">The math</Eyebrow>
          <H2 className="mt-5">
            Post every day <em>without an editor.</em>
          </H2>
        </div>
        <div className="mt-14 grid gap-4 lg:grid-cols-3">
          {cols.map((c) => (
            <div key={c.name} className={cx("rounded-[28px]", c.bad ? "border border-white/[0.07] bg-white/[0.02]" : "glow-border shadow-[0_40px_100px_-40px_rgb(190_206_22/0.35)]")}>
              <div className={cx("h-full rounded-[28px] p-7", !c.bad && "bg-[#0c0d0a]")}>
                <p className={cx("text-sm font-medium", c.bad ? "text-fog" : "text-volt")}>{c.name}</p>
                <p className={cx("mt-4 text-5xl font-semibold tracking-tight", c.bad ? "text-snow/70" : "text-snow")}>{c.price}</p>
                <p className="mt-1 text-sm text-fog">{c.unit}</p>
                <p className={cx("mt-5 inline-flex rounded-full px-3 py-1 text-xs", c.bad ? "bg-white/5 text-snow/60" : "bg-volt text-ink")}>{c.time}</p>
                <ul className="mt-6 space-y-2.5 text-[14px]">
                  {c.points.map((p) => (
                    <li key={p} className={cx("flex gap-2.5", c.bad ? "text-snow/50" : "text-snow/85")}>
                      {c.bad ? <span className="mt-[7px] h-px w-3 shrink-0 bg-snow/30" /> : <IconCheck className="mt-0.5 size-4 shrink-0 text-volt" />}
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-6 text-center text-xs text-fog/70">Editor prices are typical freelance rates for a 30–60 second short. DIY time varies with experience.</p>
      </div>
    </section>
  );
}

/* ---------------- Use cases ---------------- */

const CASES: Array<{ id: string; label: string; prompt: string; span?: string }> = [
  { id: "fitness2", label: "Gym & fitness", prompt: "20s gym reel, aggressive cuts, start with my heaviest set", span: "md:row-span-2" },
  { id: "podcast", label: "Podcast clips", prompt: "Turn my podcast into a 40s clip, remove the ums, karaoke captions" },
  { id: "beach", label: "Travel vlogs", prompt: "45s travel vlog, keep my voice, add place labels" },
  { id: "cooking", label: "Food & recipes", prompt: "Recipe reel, quick cuts, list the steps on screen", span: "md:row-span-2" },
  { id: "makeup", label: "Beauty & GRWM", prompt: "Get ready with me, soft and aesthetic, minimal captions" },
  { id: "dog", label: "Pets & funny", prompt: "Funny pet compilation, snappy cuts, boxed captions" },
  { id: "car", label: "Cinematic", prompt: "Cinematic night drive edit, slow push-ins, letterbox", span: "col-span-2" },
  { id: "fashion", label: "Fashion", prompt: "Outfit reel cut to the beat, flashes on every change", span: "col-span-2" },
];

export function UseCases() {
  return (
    <section className="bg-night">
      <div className="mx-auto max-w-6xl px-5 py-28">
        <div className="max-w-2xl">
          <Eyebrow>Use cases</Eyebrow>
          <H2 className="mt-5">
            Made for the videos <em>you actually post.</em>
          </H2>
        </div>
        <div className="mt-14 grid auto-rows-[220px] grid-cols-2 gap-3 sm:auto-rows-[260px] md:grid-cols-4">
          {CASES.map((c) => {
            const cl = clip(c.id);
            return (
              <Link key={c.id} href={login(`/app?style=${cl.vibe}&prompt=${encodeURIComponent(c.prompt)}`)} className={cx("group relative overflow-hidden rounded-[22px] ring-1 ring-white/10", c.span)}>
                <Reel clip={cl} captions={false} className="absolute inset-0" videoClassName="transition duration-700 group-hover:scale-[1.06]" />
                <div className="absolute inset-0 z-[4] flex flex-col justify-end bg-gradient-to-t from-black/80 via-black/10 to-transparent p-4">
                  <p className="font-semibold text-white">{c.label}</p>
                  <p className="mt-1 line-clamp-2 max-h-0 text-[12px] text-white/70 opacity-0 transition-all duration-300 group-hover:max-h-10 group-hover:opacity-100">“{c.prompt}”</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Pricing teaser ---------------- */

export function PricingTeaser() {
  return (
    <section className="bg-[#070806]">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-28 lg:grid-cols-[1fr_1.45fr] lg:items-center">
        <div>
          <Eyebrow>Pricing</Eyebrow>
          <H2 className="mt-5">
            Count videos, <em>not credits.</em>
          </H2>
          <p className="mt-6 max-w-md text-[17px] text-snow/65">Every plan is simply a number of finished videos. Failed edits never count. Cancel in one click.</p>
          <ButtonLink href="/pricing" variant="snow" size="lg" className="mt-8">
            Compare plans <IconArrowRight className="size-4" />
          </ButtonLink>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {Object.values(PLANS).map((p) => {
            const featured = p.id === "creator";
            return (
              <div key={p.id} className={cx("rounded-[24px]", featured ? "glow-border" : "")}>
                <div className={cx("h-full rounded-[24px] p-6", featured ? "bg-[#0f110b]" : "border border-white/[0.08] bg-white/[0.02]")}>
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-snow">{p.name}</p>
                    {featured && <span className="rounded-full bg-volt px-2 py-0.5 text-[10px] font-semibold text-ink">Popular</span>}
                  </div>
                  <p className="mt-4 text-5xl font-semibold tracking-tight text-snow">${p.usd.monthly}</p>
                  <p className="mt-2 text-sm text-fog">{p.period === "lifetime" ? `${p.videos} videos to try` : `${p.videos} videos / month`}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Final CTA ---------------- */

export function FinalCta({ signedIn }: { signedIn: boolean }) {
  const row = CLIPS.slice(0, 8);
  return (
    <section className="bg-night px-3 pb-24 sm:px-6">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[40px] border border-white/10 bg-[#0c0d0a]">
        <div className="absolute inset-0 flex items-center gap-3 opacity-40 [mask-image:radial-gradient(70%_70%_at_50%_50%,transparent_20%,black_75%)]" aria-hidden>
          <div className="flex w-max animate-rail gap-3">
            {[...row, ...row].map((c, i) => (
              <Reel key={`${c.id}-${i}`} clip={c} captions={false} className="aspect-[9/16] w-[150px] shrink-0 rounded-2xl" />
            ))}
          </div>
        </div>
        <div className="relative z-10 px-6 py-28 text-center sm:px-12">
          <h2 className="mx-auto max-w-3xl text-[clamp(40px,6vw,80px)] font-semibold leading-[0.92] tracking-[-0.045em] text-snow">
            Your camera roll is full of videos. <span className="text-shine font-serif font-normal italic">Post them.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-md text-snow/70">Two free videos, no card. See what Volt does with your own footage.</p>
          <ButtonLink href={signedIn ? "/app" : login("/app")} size="lg" className="mt-10 h-14 px-8 text-base">
            Make your first video <IconArrowRight className="size-4" />
          </ButtonLink>
          <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-fog">
            <IconLink className="size-3.5" /> Works with uploads, Google Drive and Dropbox links
          </p>
        </div>
      </div>
    </section>
  );
}
