import Link from "next/link";
import type { ReactNode } from "react";
import { PLANS } from "@/lib/plans";
import { IconArrowRight, IconChat, IconCheck, IconDownload, IconFilm, IconLink, IconPin, IconSpark, IconTerminal, IconUpload, IconWave } from "../icons";
import { ButtonLink, cx } from "../ui";
import { CaptionStudio } from "./CaptionStudio";
import { EditorMock } from "./EditorMock";
import { HeroComposer } from "./HeroComposer";
import { ChatDemo, PhoneMock, StyleSwitcher } from "./mock";

const login = (next: string) => `/login?next=${encodeURIComponent(next)}`;

/* ---------------- type ---------------- */

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("text-[13px] font-semibold uppercase tracking-[0.08em] text-volt", className)}>{children}</p>;
}

export function H2({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={cx("text-balance font-display text-[clamp(32px,4.2vw,52px)] font-extrabold leading-[1.06] tracking-[-0.035em] text-snow [&_em]:not-italic [&_em]:text-volt", className)}>
      {children}
    </h2>
  );
}

function Lead({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("text-pretty text-[17px] leading-relaxed text-fog", className)}>{children}</p>;
}

/** Lime highlight pill — the one loud word on the page. */
function Pill({ children }: { children: ReactNode }) {
  return <span className="relative mx-1 inline-block -rotate-[1.5deg] rounded-[18px] bg-volt px-4 pb-1.5 text-ink shadow-[0_18px_50px_-16px_rgb(190_206_22/0.55)]">{children}</span>;
}

function Section({ id, title, sub, center, children, className }: { id?: string; title: ReactNode; sub?: ReactNode; center?: boolean; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={cx("scroll-mt-24 border-t border-edge/70", className)}>
      <div className="mx-auto max-w-6xl px-5 py-24 sm:py-28">
        <div className={cx("max-w-2xl", center && "mx-auto text-center")}>
          <H2>{title}</H2>
          {sub && <Lead className="mt-4">{sub}</Lead>}
        </div>
        <div className="mt-12 sm:mt-14">{children}</div>
      </div>
    </section>
  );
}

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("rounded-[22px] border border-edge bg-night-2", className)}>{children}</div>;
}

/* ---------------- 1. Hero + editor ---------------- */

export function Hero({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="relative isolate overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[680px] bg-[radial-gradient(50%_55%_at_50%_0%,rgb(190_206_22/0.13),transparent_72%)]" />
      <div className="mx-auto max-w-5xl px-5 pt-14 text-center sm:pt-20">
        <h1 className="mx-auto max-w-4xl animate-rise text-balance font-display text-[clamp(34px,6.6vw,84px)] font-extrabold leading-[1.06] tracking-[-0.045em] text-snow">
          Turn raw clips into <Pill>scroll-stopping</Pill> videos
        </h1>
        <Lead className="mx-auto mt-6 max-w-2xl animate-rise [animation-delay:80ms] sm:text-lg">
          Drop your footage or paste a link and say what you want. Volt cuts it, captions it, adds motion graphics and syncs it to the beat — then you change anything by chatting.
        </Lead>
        <div className="mt-9 animate-rise [animation-delay:160ms]">
          <HeroComposer signedIn={signedIn} />
        </div>
        <ul className="mt-6 flex animate-rise flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] text-fog [animation-delay:220ms]">
          {["2 free videos — no card", "12 caption fonts", "1080p, no watermark on paid plans"].map((t) => (
            <li key={t} className="inline-flex items-center gap-1.5">
              <IconCheck className="size-3.5 text-volt" /> {t}
            </li>
          ))}
        </ul>
      </div>
      <div className="mx-auto mt-16 max-w-6xl animate-rise px-5 pb-20 [animation-delay:280ms] sm:mt-20">
        <EditorMock />
        <p className="mt-4 text-center text-[13px] text-faint">The Volt editor: chat, preview, caption fonts and timeline in one window.</p>
      </div>
    </section>
  );
}

/* ---------------- 2. What it does ---------------- */

export function Capabilities() {
  const items = [
    { icon: IconWave, t: "Cuts on the beat", d: "Every cut lands on the music. Zooms and shakes hit with the rhythm, not at random." },
    { icon: IconChat, t: "Captions in 12 fonts", d: "Word-by-word, in the language you speak. The preview matches the export." },
    { icon: IconSpark, t: "Motion graphics", d: "Hooks, number reveals, callouts and end cards, placed where they fit." },
    { icon: IconFilm, t: "Edit by chatting", d: "“Make it shorter”, “more zooms”, “new music”. Every change is a new version." },
  ];
  return (
    <section aria-label="What Volt does" className="mx-auto grid max-w-6xl gap-3 px-5 pb-24 sm:grid-cols-2 lg:grid-cols-4">
      {items.map(({ icon: Icon, t, d }) => (
        <Card key={t} className="p-5 transition hover:border-edge-2">
          <span className="flex size-9 items-center justify-center rounded-xl bg-volt/[0.12] text-volt">
            <Icon className="size-[18px]" />
          </span>
          <p className="mt-4 font-semibold text-snow">{t}</p>
          <p className="mt-1.5 text-[14px] leading-relaxed text-fog">{d}</p>
        </Card>
      ))}
    </section>
  );
}

/* ---------------- 3. Styles ---------------- */

export function Styles() {
  return (
    <Section id="styles" title={<>Same footage. <em>Any style.</em></>} sub="A style sets the pacing, the moves, the captions and the music. Pick one — or leave it on Auto and Volt chooses from what it sees.">
      <StyleSwitcher />
    </Section>
  );
}

/* ---------------- 4. Caption fonts ---------------- */

export function CaptionFonts() {
  return (
    <Section id="captions" title={<>12 caption fonts. <em>See them live.</em></>} sub="Each style has its own font, colors and animation. Tap one — the preview uses the exact font file that ends up in your export.">
      <CaptionStudio />
    </Section>
  );
}

/* ---------------- 5. How it works ---------------- */

export function HowItWorks({ signedIn }: { signedIn: boolean }) {
  return (
    <Section id="how" center title="From camera roll to posted in four steps">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Step n={1} title="Add clips or a link" body="Upload from your phone or computer, or paste a Google Drive, Dropbox or video link.">
          <div className="flex h-full flex-col justify-center gap-2">
            <div className="grid flex-1 place-items-center rounded-xl border-2 border-dashed border-edge-2 bg-night/60">
              <div className="text-center">
                <IconUpload className="mx-auto size-6 text-volt" />
                <p className="mt-1.5 text-[11.5px] font-semibold text-snow/85">Drop clips here</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-edge bg-night px-2 py-1.5 text-[11px] text-fog">
              <IconLink className="size-3.5 shrink-0 text-volt" />
              <span className="truncate">drive.google.com/file/d/1a2B…</span>
            </div>
          </div>
        </Step>
        <Step n={2} title="Say what you want" body="Plain words, like you'd text an editor. Pick a style and caption font, or leave it on Auto.">
          <div className="flex h-full flex-col justify-center gap-2">
            <p className="ml-auto w-fit max-w-[95%] rounded-2xl rounded-br-md bg-snow px-3 py-1.5 text-[12px] leading-snug text-ink">30s gym reel, Impact captions, start with the deadlift</p>
            <div className="flex flex-wrap gap-1">
              {["Hype", "Impact", "9:16", "30s"].map((c, i) => (
                <span key={c} className={cx("rounded-md px-2 py-0.5 text-[11px] font-medium", i === 0 ? "bg-volt text-ink" : "border border-edge text-fog")}>
                  {c}
                </span>
              ))}
            </div>
          </div>
        </Step>
        <Step n={3} title="Volt edits it" body="It watches every second, finds the moments, cuts to the beat and adds captions and graphics. About two minutes.">
          <div className="relative flex h-full items-end justify-center pb-1">
            <PhoneMock scene="street" caption="impact" words={["send", "it"]} progress={false} className="w-[68px] -rotate-6" />
            <PhoneMock scene="gym" grade="hype" caption="bold" words={["day", "47"]} progress={false} className="z-10 -mx-3 w-[80px]" />
            <PhoneMock scene="sunset" grade="cinematic" caption="cinema" words={["golden", "hour"]} progress={false} className="w-[68px] rotate-6" />
            <span className="absolute left-1/2 top-0 z-20 -translate-x-1/2 rounded-full bg-volt px-2 py-0.5 text-[10px] font-bold text-ink">Ready</span>
          </div>
        </Step>
        <Step n={4} title="Change it, then post" body="Ask for changes in the chat, switch to 1:1 or 16:9, then download in 1080p.">
          <div className="flex h-full items-center justify-center gap-3">
            <div className="rounded-xl border border-edge bg-night p-3 text-center">
              <svg viewBox="0 0 64 64" className="mx-auto size-11 -rotate-90" aria-hidden>
                <circle cx="32" cy="32" r="26" fill="none" stroke="var(--color-night-4)" strokeWidth="6" />
                <circle cx="32" cy="32" r="26" fill="none" stroke="var(--color-volt)" strokeWidth="6" strokeLinecap="round" strokeDasharray="163" strokeDashoffset="46" />
              </svg>
              <p className="mt-1 text-[10px] font-semibold text-snow/85">Rendering…</p>
            </div>
            <div className="space-y-1.5">
              {["9:16", "1:1", "16:9"].map((a, i) => (
                <span key={a} className={cx("block rounded-md px-2 py-0.5 text-center font-mono text-[10.5px]", i === 0 ? "bg-volt font-semibold text-ink" : "border border-edge text-fog")}>
                  {a}
                </span>
              ))}
            </div>
          </div>
        </Step>
      </div>
      <div className="mt-10 text-center">
        <ButtonLink href={signedIn ? "/app" : login("/app")} size="lg">
          Make my first video <IconArrowRight className="size-4" />
        </ButtonLink>
      </div>
    </Section>
  );
}

function Step({ n, title, body, children }: { n: number; title: string; body: string; children: ReactNode }) {
  return (
    <Card className="flex flex-col overflow-hidden text-left transition hover:-translate-y-0.5 hover:border-edge-2">
      <div className="h-44 bg-[radial-gradient(80%_70%_at_50%_0%,rgb(190_206_22/0.06),transparent)] p-4">{children}</div>
      <div className="border-t border-edge p-5">
        <h3 className="flex items-center gap-2.5 font-semibold text-snow">
          <span className="grid size-6 place-items-center rounded-full bg-volt text-xs font-bold text-ink">{n}</span>
          {title}
        </h3>
        <p className="mt-2 text-[13.5px] leading-relaxed text-fog">{body}</p>
      </div>
    </Card>
  );
}

/* ---------------- 6. Editing depth (bento) ---------------- */

export function Depth() {
  return (
    <Section title={<>The boring part of editing, <em>gone.</em></>} sub="Volt reads every word and watches every frame, so the fiddly work is done before you see the first cut.">
      <div className="grid gap-3 lg:grid-cols-2">
        <Card className="p-6 sm:p-7">
          <h3 className="font-display text-xl font-bold text-snow">Cuts the dead air</h3>
          <p className="mt-2 text-[14.5px] leading-relaxed text-fog">Pauses, “um”s, false starts and retakes come out. Jump cuts get a subtle punch-in so nobody notices.</p>
          <div className="mt-6">
            <TranscriptMock />
          </div>
        </Card>

        <Card className="p-6 sm:p-7">
          <h3 className="font-display text-xl font-bold text-snow">Already edited? Enhance it.</h3>
          <p className="mt-2 text-[14.5px] leading-relaxed text-fog">Upload a finished video and Volt keeps your cut and audio exactly — then adds captions, zooms and graphics.</p>
          <div className="mt-6 flex items-center justify-center gap-4 rounded-2xl border border-edge bg-night p-5 sm:gap-6">
            <div className="w-[120px] sm:w-[140px]">
              <PhoneMock scene="podcast" grade="raw" progress={false} />
              <p className="mt-2 text-center text-[11.5px] font-medium text-faint">Your video</p>
            </div>
            <IconArrowRight className="size-5 shrink-0 text-volt" />
            <div className="w-[120px] sm:w-[140px]">
              <PhoneMock scene="podcast" grade="vlog" caption="comic" words={["she", "did", "NOT", "just", "say", "that"]} zoom hook="WAIT FOR IT" progress={false} />
              <p className="mt-2 text-center text-[11.5px] font-medium text-volt">Enhanced by Volt</p>
            </div>
          </div>
        </Card>

        <Card className="p-6 sm:p-7">
          <h3 className="font-display text-xl font-bold text-snow">Change anything by chatting</h3>
          <p className="mt-2 text-[14.5px] leading-relaxed text-fog">No timeline wrangling. Ask in plain words; Volt re-edits and keeps what you liked. Every change is a version you can go back to.</p>
          <div className="mt-6">
            <ChatDemo />
          </div>
        </Card>

        <Card className="flex flex-col p-6 sm:p-7">
          <h3 className="font-display text-xl font-bold text-snow">Motion graphics that know the moment</h3>
          <p className="mt-2 text-[14.5px] leading-relaxed text-fog">Say “10,000 steps” and the number counts up. Mention a place and a label slides in. Designed for that exact second.</p>
          <GraphicsShowcase />
        </Card>
      </div>
    </Section>
  );
}

function TranscriptMock() {
  const lines: Array<{ t: string; parts: Array<[string, "keep" | "cut" | "retake"]> }> = [
    { t: "0:00", parts: [["So, ", "keep"], ["um, ", "cut"], ["here's the thing about starting.", "keep"]] },
    { t: "0:04", parts: [["Everyone tells you to ", "keep"], ["like, ", "cut"], ["wait for the right moment.", "keep"]] },
    { t: "0:09", parts: [["You should— uh, let me redo that.", "retake"]] },
    { t: "0:13", parts: [["You should just start.", "keep"]] },
  ];
  return (
    <div className="rounded-2xl border border-edge bg-night p-4">
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-semibold text-snow/85">Transcript</p>
        <span className="rounded-md bg-volt px-2 py-0.5 text-[11px] font-bold text-ink">−6.4s dead air</span>
      </div>
      <div className="mt-3 space-y-2.5 text-[14px] leading-relaxed">
        {lines.map((l) => (
          <p key={l.t} className="flex gap-3">
            <span className="w-8 shrink-0 font-mono text-[11px] leading-6 text-faint">{l.t}</span>
            <span>
              {l.parts.map(([w, k], i) =>
                k === "keep" ? (
                  <span key={i} className="text-snow/90">
                    {w}
                  </span>
                ) : (
                  <span key={i} className="rounded bg-danger/15 px-0.5 text-[#ff8a8e] line-through decoration-[#ff8a8e]/70">
                    {w}
                    {k === "retake" && <span className="ml-1.5 rounded bg-danger/25 px-1 text-[10px] font-semibold uppercase no-underline">retake</span>}
                  </span>
                ),
              )}
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}

function GraphicsShowcase() {
  return (
    <div className="mt-6 grid flex-1 grid-cols-2 gap-2.5 rounded-2xl border border-edge bg-night p-4" aria-hidden>
      <div className="flex items-center justify-center rounded-xl bg-[radial-gradient(90%_90%_at_30%_10%,#2a3322,#0e110b)] p-3">
        <span className="-rotate-2 bg-volt px-2 py-1 text-center font-display text-[13px] font-black uppercase leading-tight text-ink shadow-[0_4px_0_rgb(0_0_0/0.4)]">
          I walked every day
          <br />
          for 30 days
        </span>
      </div>
      <div className="flex flex-col items-center justify-center rounded-xl bg-[radial-gradient(90%_90%_at_70%_10%,#2a3322,#0e110b)] p-3">
        <span className="countup font-display text-[34px] font-black leading-none text-volt tabular-nums [paint-order:stroke_fill] [-webkit-text-stroke:3px_#000]" />
        <span className="mt-1 bg-black px-1.5 text-[10px] font-black uppercase tracking-wide text-white">steps a day</span>
      </div>
      <div className="flex items-center justify-center rounded-xl bg-[radial-gradient(90%_90%_at_30%_90%,#2a3322,#0e110b)] p-3">
        <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[12px] font-bold text-ink shadow-lg">
          <IconPin className="size-3.5 text-[#e5484d]" /> Day 1 · Bali
        </span>
      </div>
      <div className="flex items-center justify-center rounded-xl bg-[radial-gradient(90%_90%_at_70%_90%,#2a3322,#0e110b)] p-3">
        <span className="font-poster text-[30px] uppercase leading-none text-white [paint-order:stroke_fill] [-webkit-text-stroke:2px_#000]">
          WAIT<span className="text-hot">.</span>
        </span>
      </div>
    </div>
  );
}

/* ---------------- 7. Agents ---------------- */

export function Agents({ appUrl }: { appUrl: string }) {
  return (
    <Section id="agents" title={<>Your AI agent can <em>edit videos now.</em></>} sub="Connect Volt to Claude, Codex, Cursor or ChatGPT and just ask for the video. Your agent uploads, edits and hands you the file. Or do it all right here in Volt.">
      <div className="grid gap-3 lg:grid-cols-[1.15fr_1fr]">
        <AgentTerminal />
        <div className="grid gap-3">
          <Card className="p-6">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-night-4">
                <IconTerminal className="size-[18px] text-volt" />
              </span>
              <p className="font-display text-lg font-bold text-snow">MCP server</p>
            </div>
            <p className="mt-2 text-sm text-fog">Works with Claude, ChatGPT, Cursor, Codex and any MCP client. One key from Connections.</p>
            <pre className="scroll-thin mt-4 overflow-x-auto rounded-xl border border-edge bg-night p-3.5 font-mono text-[12px] leading-relaxed text-snow/80">
              <span className="text-faint">$</span> claude mcp add --transport http volt {appUrl}/api/mcp \{"\n"}    --header <span className="text-volt">&quot;Authorization: Bearer volt_sk_…&quot;</span>
            </pre>
          </Card>
          <Card className="p-6">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-night-4">
                <IconSpark className="size-[18px] text-volt" />
              </span>
              <p className="font-display text-lg font-bold text-snow">Agent skill</p>
            </div>
            <p className="mt-2 text-sm text-fog">A ready-made SKILL.md that teaches Claude Code, Codex and Cursor to edit with Volt — styles, caption fonts, enhance mode and follow-up changes.</p>
            <a href="/skills/volt/SKILL.md" download className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl border border-edge-2 bg-night px-4 text-sm font-semibold text-snow transition hover:border-volt/60">
              <IconDownload className="size-4 text-volt" /> Download SKILL.md
            </a>
          </Card>
          <div className="flex flex-col justify-between gap-4 rounded-[22px] bg-volt p-6 text-ink sm:flex-row sm:items-center">
            <div>
              <p className="font-display text-lg font-extrabold">Agent plan · ${PLANS.agent.usd.monthly}/mo</p>
              <p className="mt-1 text-sm text-ink/75">
                {PLANS.agent.videos} videos a month through your AI. Editing inside Volt starts at ${PLANS.creator.usd.monthly}.
              </p>
            </div>
            <Link href={login("/app/connections")} className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-ink px-4 text-sm font-semibold text-volt transition hover:bg-black">
              Connect your AI
            </Link>
          </div>
        </div>
      </div>
    </Section>
  );
}

function AgentTerminal() {
  const steps = [
    { tool: "volt_upload_files", detail: "3 clips · 214 MB", done: true },
    { tool: "volt_start_video", detail: "fitness · 30s · Impact captions", done: true },
    { tool: "volt_get_video", detail: "editing… 64%", done: false },
    { tool: "volt_get_video", detail: "ready · 30.0s · 1080p", done: true },
  ];
  return (
    <div className="overflow-hidden rounded-[22px] border border-edge bg-[#0a0b09]">
      <div className="flex items-center gap-2 border-b border-edge px-4 py-3">
        <span className="size-2.5 rounded-full bg-[#ff5f57]" />
        <span className="size-2.5 rounded-full bg-[#febc2e]" />
        <span className="size-2.5 rounded-full bg-[#28c840]" />
        <div className="ml-3 flex gap-1 text-[11px]">
          {["Claude Code", "Codex", "Cursor"].map((t, i) => (
            <span key={t} className={cx("rounded-md px-2 py-0.5", i === 0 ? "bg-white/10 text-snow" : "text-faint")}>
              {t}
            </span>
          ))}
        </div>
      </div>
      <div className="space-y-3 p-5 font-mono text-[12.5px] leading-relaxed">
        <p className="text-snow">
          <span className="text-volt">›</span> Use Volt to turn ./gym-clips into a 30s reel with Impact captions. Start with the deadlift.
        </p>
        {steps.map((s, i) => (
          <p key={i} className="flex items-center gap-2 text-snow/80">
            <span className={cx("size-2 shrink-0 rounded-full", s.done ? "bg-volt" : "animate-blink bg-[#febc2e]")} />
            <span className="text-[#9ecbff]">{s.tool}</span>
            <span className="truncate text-faint">{s.detail}</span>
            {s.done && <IconCheck className="ml-auto size-3.5 shrink-0 text-volt" />}
          </p>
        ))}
        <div className="flex items-center gap-3 rounded-xl border border-edge bg-night-2 p-2.5 font-sans">
          <div className="w-12 shrink-0">
            <PhoneMock scene="gym" grade="hype" bezel={false} progress={false} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-snow">gym-reel-v1.mp4</p>
            <p className="text-xs text-fog">30.0s · 1080p · 9:16</p>
          </div>
          <span className="ml-auto inline-flex items-center gap-1 rounded-lg bg-volt px-2.5 py-1 text-xs font-bold text-ink">
            <IconDownload className="size-3.5" /> Download
          </span>
        </div>
        <p className="text-snow/80">Done — your reel is ready. Want a second take with Comic captions?</p>
      </div>
    </div>
  );
}

/* ---------------- 8. Closing CTA ---------------- */

export function ClosingCta({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="px-5 pb-20 pt-6">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[28px] bg-volt px-6 py-16 text-center text-ink sm:py-20">
        <svg className="pointer-events-none absolute inset-0 size-full opacity-25" viewBox="0 0 800 300" preserveAspectRatio="none" aria-hidden>
          <path d="M0 220 C 200 120, 320 280, 520 170 S 760 60, 800 120" fill="none" stroke="#0e0f0c" strokeWidth="1.5" />
          <path d="M0 250 C 220 160, 340 300, 540 200 S 770 90, 800 150" fill="none" stroke="#0e0f0c" strokeWidth="1" />
        </svg>
        <div className="relative">
          <h2 className="mx-auto max-w-3xl text-balance font-display text-[clamp(32px,4.8vw,60px)] font-extrabold leading-[1.04] tracking-[-0.04em]">Your camera roll is full of videos. Post them.</h2>
          <p className="mx-auto mt-4 max-w-md text-[16px] text-ink/75">Two free videos, no card. See what Volt does with your own footage.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={signedIn ? "/app" : login("/app")} className="inline-flex h-12 items-center gap-2 rounded-xl bg-ink px-6 text-[15px] font-semibold text-volt transition hover:bg-black">
              Start editing free <IconArrowRight className="size-4" />
            </Link>
            <Link href="/pricing" className="inline-flex h-12 items-center rounded-xl border-2 border-ink px-6 text-[15px] font-semibold transition hover:bg-ink/10">
              See pricing
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
