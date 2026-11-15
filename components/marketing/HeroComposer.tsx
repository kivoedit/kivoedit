"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Vibe } from "@/engine/types";
import { enterToSubmit } from "@/lib/keys";
import { useMotionPaused } from "@/lib/motion";
import { IconArrowRight, IconFilm, IconLink, IconSpark, IconUpload } from "../icons";
import { cx } from "../ui";

type Mode = "edit" | "enhance";

const EXAMPLES: Record<Mode, string[]> = {
  edit: [
    "30s gym reel, hard cuts on the beat, start with my heaviest set",
    "Turn my trip clips into a 45s vlog, keep my voice, add place labels",
    "Hype edit of my skate clips with flashes and whip transitions",
    "Clean up my podcast clip, remove the ums, big yellow captions",
  ],
  enhance: ["Add bold word-by-word captions and a hook in the first second", "Keep my cut, add zooms on the punchlines and Comic captions", "Add captions in Hindi and a follow end card"],
};

const STYLES: Array<{ id: Vibe | "auto"; label: string; dot: string }> = [
  { id: "auto", label: "Auto", dot: "bg-volt" },
  { id: "hype", label: "Hype", dot: "bg-[#ff5c39]" },
  { id: "talking", label: "Talking head", dot: "bg-[#ffd60a]" },
  { id: "vlog", label: "Vlog", dot: "bg-[#3dff8b]" },
  { id: "cinematic", label: "Cinematic", dot: "bg-[#7cd3ff]" },
  { id: "aesthetic", label: "Aesthetic", dot: "bg-[#ffb4d0]" },
  { id: "fitness", label: "Fitness", dot: "bg-[#ff2d7a]" },
  { id: "funny", label: "Funny", dot: "bg-[#ff9f1a]" },
];

/** Landing-page composer: everything you choose travels into the editor after sign-in. */
export function HeroComposer({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("edit");
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [showLink, setShowLink] = useState(false);
  const [style, setStyle] = useState<Vibe | "auto">("auto");
  const [hint, setHint] = useState("");
  const paused = useMotionPaused();

  // Typewriter placeholder cycling through example prompts.
  useEffect(() => {
    if (text || paused) {
      setHint(EXAMPLES[mode][0]!);
      return;
    }
    const list = EXAMPLES[mode];
    let ex = 0;
    let n = 0;
    let dir = 1;
    const t = setInterval(() => {
      const full = list[ex]!;
      n += dir;
      if (n > full.length + 28) dir = -2;
      if (n <= 0) {
        dir = 1;
        ex = (ex + 1) % list.length;
      }
      setHint(full.slice(0, Math.max(0, Math.min(n, full.length))));
    }, 42);
    return () => clearInterval(t);
  }, [text, paused, mode]);

  const go = () => {
    const params = new URLSearchParams();
    if (text.trim()) params.set("prompt", text.trim());
    if (link.trim()) params.set("link", link.trim());
    if (style !== "auto") params.set("style", style);
    if (mode === "enhance") params.set("mode", "enhance");
    const next = `/app${params.size ? `?${params}` : ""}`;
    router.push(signedIn ? next : `/login?next=${encodeURIComponent(next)}`);
  };

  return (
    <div className="mx-auto w-full max-w-[720px] text-left">
      <div className="rounded-[22px] border border-edge-2 bg-night-2 p-2 shadow-[0_30px_90px_-40px_rgb(0_0_0/0.9)]">
        <div role="tablist" aria-label="What are you starting from" className="flex gap-1 rounded-[14px] bg-night p-1">
          {(
            [
              { id: "edit", label: "Edit raw clips", short: "Raw clips", icon: IconFilm },
              { id: "enhance", label: "Enhance a finished video", short: "Finished video", icon: IconSpark },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={mode === t.id}
              onClick={() => setMode(t.id)}
              className={cx(
                "flex h-9 min-w-0 flex-1 items-center justify-center gap-2 rounded-[10px] px-2 text-[13px] font-semibold transition",
                mode === t.id ? "bg-night-4 text-snow shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]" : "text-fog hover:text-snow",
              )}
            >
              <t.icon className="size-4 shrink-0" />
              <span className="truncate sm:hidden">{t.short}</span>
              <span className="hidden truncate sm:inline">{t.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-start gap-2 px-2 pt-2">
          <label htmlFor="hero-prompt" className="sr-only">
            Describe your edit
          </label>
          <textarea
            id="hero-prompt"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={enterToSubmit(go)}
            rows={3}
            placeholder={hint || "Describe your edit…"}
            className="block min-h-[92px] w-full resize-none bg-transparent px-1 pt-1.5 text-[16px] leading-relaxed text-snow outline-none placeholder:text-faint"
          />
        </div>

        {showLink && (
          <div className="mx-2 mb-1 flex items-center gap-2 rounded-xl border border-edge bg-night px-3">
            <IconLink className="size-4 text-fog" />
            <input
              autoFocus
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={enterToSubmit(go)}
              aria-label="Video link"
              placeholder="Paste a Google Drive, Dropbox or .mp4 link"
              className="h-10 flex-1 bg-transparent text-sm text-snow outline-none placeholder:text-faint"
            />
          </div>
        )}

        {mode === "edit" && (
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-2 py-1.5" role="radiogroup" aria-label="Editing style">
            {STYLES.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={style === s.id}
                onClick={() => setStyle(s.id)}
                className={cx(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-medium transition",
                  style === s.id ? "border-volt/70 bg-volt/10 text-snow" : "border-edge text-fog hover:border-edge-2 hover:text-snow",
                )}
              >
                {s.id === "auto" ? <IconSpark className="size-3.5 text-volt" /> : <span className={cx("size-2 rounded-full", s.dot)} />}
                {s.label}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-edge px-1.5 pt-2">
          <div className="flex items-center gap-1">
            <button type="button" onClick={go} className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-[13px] font-semibold text-snow transition hover:bg-white/[0.05]">
              <IconUpload className="size-4 text-volt" />
              <span className="sm:hidden">Upload</span>
              <span className="hidden sm:inline">{mode === "enhance" ? "Upload video" : "Add clips"}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowLink(!showLink)}
              aria-pressed={showLink}
              className={cx("inline-flex h-10 items-center gap-2 rounded-xl px-3 text-[13px] font-semibold transition", showLink ? "bg-white/[0.07] text-snow" : "text-snow hover:bg-white/[0.05]")}
            >
              <IconLink className="size-4 text-volt" /> <span className="sm:hidden">Link</span>
              <span className="hidden sm:inline">Paste link</span>
            </button>
          </div>
          <button
            type="button"
            onClick={go}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-volt px-4 text-[14px] font-bold text-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_3px_0_var(--color-volt-shadow)] transition hover:-translate-y-px hover:bg-volt-bright active:translate-y-0.5 active:shadow-none"
          >
            <span className="sm:hidden">Create</span>
            <span className="hidden sm:inline">Create video</span> <IconArrowRight className="size-4" />
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2 text-[13px] text-fog">
        <span>or edit from</span>
        {["Claude", "ChatGPT", "Cursor", "Codex"].map((a, i) => (
          <span key={a}>
            <Link href="/#agents" className="font-medium text-snow/90 underline decoration-edge-2 underline-offset-4 transition hover:text-volt hover:decoration-volt">
              {a}
            </Link>
            {i < 3 && <span className="text-faint">,</span>}
          </span>
        ))}
      </div>
    </div>
  );
}
