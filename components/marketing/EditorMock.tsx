import { CaptionSample } from "../art";
import { IconPlay, IconSpark } from "../icons";
import { cx } from "../ui";
import { PhoneMock } from "./mock";

/**
 * A faithful, animated picture of the Volt editor: chat on the left, preview in the middle, style inspector on the
 * right, timeline underneath. Pure markup — no video files — so the hero stays light.
 */

const SHOTS: Array<{ w: number; c: string; l: string }> = [
  { w: 9, c: "linear-gradient(160deg,#3a4230,#151810)", l: "Deadlift" },
  { w: 6, c: "linear-gradient(160deg,#2a3340,#10141a)", l: "" },
  { w: 11, c: "linear-gradient(160deg,#4a3a2a,#191109)", l: "Bench" },
  { w: 7, c: "linear-gradient(160deg,#30284a,#100c1c)", l: "" },
  { w: 10, c: "linear-gradient(160deg,#3a4230,#151810)", l: "Squat" },
  { w: 5, c: "linear-gradient(160deg,#4a2f36,#190e11)", l: "" },
  { w: 12, c: "linear-gradient(160deg,#2c4038,#0f1813)", l: "Pull-ups" },
  { w: 8, c: "linear-gradient(160deg,#3a3a2a,#141409)", l: "" },
  { w: 9, c: "linear-gradient(160deg,#40302a,#170f0b)", l: "Finish" },
];
const CAPTIONS: Array<{ w: number; t: string }> = [
  { w: 10, t: "ONE MORE" },
  { w: 8, t: "REP" },
  { w: 13, t: "LET'S GO" },
  { w: 9, t: "NO DAYS" },
  { w: 11, t: "OFF" },
  { w: 12, t: "DAY 47" },
  { w: 10, t: "KEEP GOING" },
];
const WAVE = Array.from({ length: 96 }, (_, i) => 20 + Math.round(72 * Math.abs(Math.sin(i * 0.47) * Math.cos(i * 0.13 + 1))));

function Track({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex h-full items-center gap-2">
      <span className="w-14 shrink-0 text-[10.5px] font-medium text-faint sm:w-16">{label}</span>
      <div className="relative flex h-full min-w-0 flex-1 gap-[3px]">{children}</div>
    </div>
  );
}

export function EditorMock() {
  return (
    <div className="overflow-hidden rounded-[20px] border border-edge-2 bg-night-2 text-left shadow-[0_60px_140px_-60px_rgb(0_0_0/1)]" aria-label="The Volt editor" role="img">
      {/* title bar */}
      <div className="flex h-11 items-center gap-3 border-b border-edge px-4">
        <span className="flex gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
        </span>
        <span className="ml-1 text-[13px] font-semibold text-snow">Gym reel</span>
        <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] text-fog">v3</span>
        <div className="ml-auto flex items-center gap-1.5">
          <span className="hidden rounded-lg border border-edge bg-night px-2 py-1 font-mono text-[11px] text-snow/80 sm:inline">9:16 · 30s</span>
          <span className="rounded-lg bg-volt px-2.5 py-1 text-[11.5px] font-bold text-ink shadow-[0_2px_0_var(--color-volt-shadow)]">Download</span>
        </div>
      </div>

      <div className="grid md:grid-cols-[1fr_220px] lg:grid-cols-[250px_1fr_230px]">
        {/* chat */}
        <div className="hidden flex-col gap-2.5 border-r border-edge p-4 lg:flex">
          <p className="flex items-center gap-2 text-[12px] font-semibold text-snow">
            <span className="flex size-5 items-center justify-center rounded-md bg-volt text-[10px] font-black text-ink">V</span> Volt AI
          </p>
          <p className="ml-auto w-fit max-w-[92%] rounded-2xl rounded-br-md bg-snow px-3 py-1.5 text-[12px] leading-snug text-ink">30s gym reel, hard cuts on the beat, start with the deadlift</p>
          <p className="w-fit max-w-[92%] rounded-2xl rounded-bl-md border border-edge bg-night-3 px-3 py-1.5 text-[12px] leading-snug text-snow/85">Found 14 strong moments in 9 clips. Cut on the beat, Impact captions, hook up front.</p>
          <p className="ml-auto w-fit max-w-[92%] rounded-2xl rounded-br-md bg-snow px-3 py-1.5 text-[12px] leading-snug text-ink">make the hook bigger</p>
          <p className="w-fit max-w-[92%] rounded-2xl rounded-bl-md border border-edge bg-night-3 px-3 py-1.5 text-[12px] leading-snug text-snow/85">
            Done — bigger hook, same cut. <span className="font-mono text-[10.5px] text-volt">v3</span>
          </p>
          <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
            {["Shorter", "More zooms", "New music"].map((x) => (
              <span key={x} className="rounded-lg border border-edge px-2 py-1 text-[11px] text-snow/75">
                {x}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-edge bg-night px-2.5 py-2 text-[11.5px] text-faint">
            <span className="flex-1">Tell Volt what to change…</span>
            <span className="flex size-5 items-center justify-center rounded-md bg-volt text-[11px] text-ink">↑</span>
          </div>
        </div>

        {/* preview */}
        <div className="relative flex items-center justify-center bg-[radial-gradient(60%_55%_at_50%_45%,#1e2119,#0d0e0b)] px-6 py-7 sm:py-9">
          <PhoneMock scene="gym" grade="hype" caption="impact" words={["one", "more", "rep", "let's", "go", "no", "days", "off"]} hook="DAY 47" className="w-[190px] sm:w-[220px]" />
          <div className="absolute bottom-3 left-4 flex items-center gap-2 font-mono text-[11px] text-fog">
            <span className="flex size-6 items-center justify-center rounded-full bg-white/10 text-snow">
              <IconPlay className="size-3" />
            </span>
            0:07 / 0:30
          </div>
        </div>

        {/* inspector */}
        <div className="hidden space-y-4 border-l border-edge p-4 md:block">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-faint">Style</p>
            <div className="mt-1.5 flex gap-1.5">
              <span className="rounded-lg bg-volt px-2 py-1 text-[11.5px] font-semibold text-ink">Hype</span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-edge px-2 py-1 text-[11.5px] text-snow/75">
                <IconSpark className="size-3" /> Auto
              </span>
            </div>
          </div>
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-faint">Captions</p>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {(["bold", "impact", "comic", "cinema", "bubble", "marker"] as const).map((id) => (
                <div key={id} className={cx("flex h-10 items-center justify-center overflow-hidden rounded-lg bg-[radial-gradient(80%_80%_at_30%_20%,#2c3524,#0f120c)]", id === "impact" && "ring-2 ring-volt")}>
                  <CaptionSample styleId={id} words={["go"]} active={0} size={0.55} />
                </div>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-faint">Motion graphics</p>
            <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg border border-edge bg-night p-0.5 text-center text-[11px]">
              {["Off", "Subtle", "Rich"].map((x) => (
                <span key={x} className={cx("rounded-md py-1", x === "Rich" ? "bg-snow font-semibold text-ink" : "text-snow/65")}>
                  {x}
                </span>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-faint">Music</p>
            <p className="mt-1.5 text-[12px] text-snow/85">Volt picks · 128 BPM</p>
          </div>
        </div>
      </div>

      {/* timeline */}
      <div className="border-t border-edge px-3 pb-3 pt-2 sm:px-4">
        <div className="flex items-center gap-2 pb-1.5">
          <span className="w-14 shrink-0 sm:w-16" />
          <div className="flex flex-1 justify-between font-mono text-[10px] text-faint">
            {["0:00", "0:05", "0:10", "0:15", "0:20", "0:25", "0:30"].map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        </div>
        <div className="relative space-y-1.5">
          <div className="h-9">
            <Track label="Video">
              {SHOTS.map((s, i) => (
                <div key={i} className="relative h-full overflow-hidden rounded-[6px] ring-1 ring-white/[0.06]" style={{ flex: s.w, background: s.c }}>
                  {s.l && <span className="absolute bottom-1 left-1.5 hidden text-[9.5px] font-medium text-white/70 sm:block">{s.l}</span>}
                </div>
              ))}
            </Track>
          </div>
          <div className="h-6">
            <Track label="Captions">
              {CAPTIONS.map((c, i) => (
                <div key={i} className="flex h-full items-center overflow-hidden rounded-[5px] bg-volt/85 px-1.5" style={{ flex: c.w }}>
                  <span className="truncate font-poster text-[10px] tracking-wide text-ink">{c.t}</span>
                </div>
              ))}
            </Track>
          </div>
          <div className="h-6">
            <Track label="Graphics">
              <div className="flex h-full items-center rounded-[5px] border border-volt/60 bg-volt/10 px-1.5 text-[10px] font-semibold text-volt" style={{ flex: 9 }}>
                Hook
              </div>
              <div style={{ flex: 26 }} />
              <div className="flex h-full items-center rounded-[5px] border border-hot/60 bg-hot/10 px-1.5 text-[10px] font-semibold text-[#ff7aa8]" style={{ flex: 10 }}>
                140 KG
              </div>
              <div style={{ flex: 25 }} />
              <div className="flex h-full items-center rounded-[5px] border border-edge-2 bg-white/[0.04] px-1.5 text-[10px] font-semibold text-snow/70" style={{ flex: 10 }}>
                End card
              </div>
            </Track>
          </div>
          <div className="h-8">
            <Track label="Music">
              <div className="flex h-full flex-1 items-center gap-[2px] rounded-[6px] bg-white/[0.03] px-1">
                {WAVE.map((h, i) => (
                  <span key={i} className={cx("flex-1 rounded-full", i % 8 === 0 ? "bg-volt/80" : "bg-white/25")} style={{ height: `${h}%` }} />
                ))}
              </div>
            </Track>
          </div>
          {/* playhead over the tracks */}
          <div className="pointer-events-none absolute inset-y-[-4px] left-16 right-0 sm:left-[72px]" aria-hidden>
            <div className="playhead absolute inset-y-0 w-px bg-snow">
              <span className="absolute -left-[5px] -top-1 size-[11px] rotate-45 rounded-[2px] bg-snow" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
