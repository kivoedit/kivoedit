"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { IconArrowRight, IconLink, IconSpark, IconUpload } from "../icons";
import { cx } from "../ui";

const CHIPS = [
  { label: "Cut it to the beat", text: "Cut my clips to the beat with punchy zooms" },
  { label: "Big captions", text: "Add bold word-by-word captions" },
  { label: "Remove the pauses", text: "Talking head: remove the pauses and filler words, add a hook" },
  { label: "Motion graphics", text: "Add a hook at the start and rich motion graphics" },
  { label: "Travel vlog", text: "Turn my clips into a 45 second travel vlog, keep my voice" },
];

const EXAMPLES = [
  "30s gym reel, hard cuts on the beat, start with my heaviest set…",
  "Clean up my podcast clip, remove the ums, big yellow captions…",
  "Aesthetic day-in-my-life, slow and dreamy, minimal captions…",
  "Hype edit of my skate clips, flashes and whip transitions…",
];

/** Landing-page composer: whatever you type travels into the editor after sign-in. */
export function HeroComposer({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [showLink, setShowLink] = useState(false);
  const [hint, setHint] = useState("");

  // Typewriter placeholder cycling through example prompts.
  useEffect(() => {
    if (text || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let ex = 0;
    let n = 0;
    let dir = 1;
    const t = setInterval(() => {
      const full = EXAMPLES[ex]!;
      n += dir;
      if (n > full.length + 24) dir = -2;
      if (n <= 0) {
        dir = 1;
        ex = (ex + 1) % EXAMPLES.length;
      }
      setHint(full.slice(0, Math.max(0, Math.min(n, full.length))));
    }, 45);
    return () => clearInterval(t);
  }, [text]);

  const go = () => {
    const params = new URLSearchParams();
    if (text.trim()) params.set("prompt", text.trim());
    if (link.trim()) params.set("link", link.trim());
    const next = `/app${params.size ? `?${params}` : ""}`;
    router.push(signedIn ? next : `/login?next=${encodeURIComponent(next)}`);
  };

  return (
    <div className="mx-auto w-full max-w-[720px] text-left">
      <div className="glow-border rounded-[28px] shadow-[0_40px_120px_-40px_rgb(190_206_22/0.35)]">
        <div className="rounded-[28px] border border-white/10 bg-[#0d0e0b]/85 p-2 backdrop-blur-2xl">
          <div className="flex items-stretch gap-2">
            <button
              type="button"
              onClick={go}
              className="group flex shrink-0 flex-col items-center justify-center gap-1.5 rounded-[22px] border border-dashed border-white/15 bg-white/[0.03] px-5 text-center transition hover:border-volt/60 hover:bg-volt/[0.06]"
              aria-label="Add your clips"
            >
              <span className="flex size-10 items-center justify-center rounded-2xl bg-volt text-ink shadow-[0_8px_24px_-8px_rgb(190_206_22/0.8)] transition group-hover:scale-105">
                <IconUpload className="size-5" />
              </span>
              <span className="text-[12px] font-medium text-snow/85">Add clips</span>
            </button>
            <div className="min-w-0 flex-1">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    go();
                  }
                }}
                rows={3}
                placeholder={hint || "Describe your edit…"}
                aria-label="Describe your edit"
                className="block w-full resize-none bg-transparent px-3 pt-3 text-[16px] text-snow outline-none placeholder:text-fog"
              />
            </div>
          </div>
          {showLink && (
            <div className="mx-1 mt-2 flex items-center gap-2 rounded-2xl border border-white/10 bg-black/40 px-3">
              <IconLink className="size-4 text-fog" />
              <input
                autoFocus
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="Paste a Google Drive, Dropbox or .mp4 link"
                className="h-11 flex-1 bg-transparent text-sm text-snow outline-none placeholder:text-fog"
              />
            </div>
          )}
          <div className="mt-2 flex items-center justify-between gap-2 px-1 pb-0.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowLink(!showLink)}
                aria-label="Paste a link"
                className={cx("inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs transition", showLink ? "border-volt bg-volt text-ink" : "border-white/10 text-snow/75 hover:border-white/30")}
              >
                <IconLink className="size-3.5" /> <span className="hidden sm:inline">Link</span>
              </button>
              <span className="hidden h-9 items-center gap-1.5 rounded-full border border-white/10 px-3 text-xs text-snow/75 sm:inline-flex">
                <IconSpark className="size-3.5 text-volt" /> Auto style
              </span>
              <span className="hidden h-9 items-center rounded-full border border-white/10 px-3 text-xs text-snow/75 sm:inline-flex">9:16</span>
            </div>
            <button
              type="button"
              onClick={go}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-volt px-5 text-[15px] font-semibold text-ink shadow-[inset_0_-2px_0_rgb(0_0_0/0.14),0_10px_30px_-10px_rgb(190_206_22/0.8)] transition hover:bg-volt-bright active:scale-[0.98]"
            >
              Create video <IconArrowRight className="size-4" />
            </button>
          </div>
        </div>
      </div>
      <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:justify-center">
        {CHIPS.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => setText(c.text)}
            className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-[13px] text-snow/75 backdrop-blur transition hover:border-volt/50 hover:text-snow"
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}
