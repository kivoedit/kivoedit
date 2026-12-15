"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { api } from "@/lib/client-api";
import { IconX } from "../icons";
import { Button, Spinner, cx } from "../ui";
import { PhotoChoice } from "./ReviewForm";

const DISMISS_KEY = "kivoedit-review-dismissed";

/**
 * Asks for a review after someone downloads a finished video. Every rating is accepted (good or bad); the text is only
 * shown on the website if they tick the box AND an admin approves it. Dismissing hides the prompt for good.
 */
export function ReviewPrompt({ open, projectId, onClose }: { open: boolean; projectId: string; onClose: () => void }) {
  const [eligible, setEligible] = useState(false);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [body, setBody] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [consent, setConsent] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [showPhoto, setShowPhoto] = useState(true);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    try {
      if (localStorage.getItem(DISMISS_KEY)) return;
    } catch {
      /* storage blocked: still ask */
    }
    api<{ mine: unknown; canReview: boolean; photo: string | null }>("/api/reviews")
      .then((r) => {
        setEligible(r.canReview && !r.mine);
        setPhoto(r.photo);
      })
      .catch(() => setEligible(false));
  }, [open]);

  if (!open || !eligible) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
    onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setState("sending");
    try {
      await api("/api/reviews", { body: { rating, body, displayName: name, role: role || undefined, consent, showPhoto: Boolean(photo) && showPhoto, projectId } });
      setState("done");
      try {
        localStorage.setItem(DISMISS_KEY, "reviewed");
      } catch {
        /* ignore */
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send that. Try again.");
      setState("idle");
    }
  };

  return (
    <div role="dialog" aria-label="Rate KivoEdit" style={{ "--origin": "100% 100%" } as CSSProperties} className="ke-pop ke-pop-surface absolute bottom-4 right-4 z-30 w-[min(360px,calc(100%-2rem))] rounded-[24px] p-5 text-left">
      <button type="button" onClick={dismiss} aria-label="Close" className="ke-icon-btn ke-hit absolute right-3 top-3 size-9 rounded-full">
        <IconX className="size-4" />
      </button>
      {state === "done" ? (
        <div className="pr-6">
          <p className="font-display text-[17px] font-bold tracking-[-0.03em] text-snow">Thank you!</p>
          <p className="mt-1.5 text-[14px] leading-relaxed text-fog">{consent ? "We read every review. Yours will show on the site once it's approved." : "We read every review. It stays private, as you asked."}</p>
          <Button size="sm" variant="outline" className="mt-4" onClick={onClose}>
            Close
          </Button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <p className="pr-8 font-display text-[17px] font-bold tracking-[-0.03em] text-snow">How did KivoEdit do?</p>
          <div className="mt-3 flex gap-1" role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} star${n > 1 ? "s" : ""}`}
                onMouseEnter={() => setHover(n)}
                onClick={() => setRating(n)}
                className={cx("ke-hit relative text-[30px] leading-none transition hover:scale-110", (hover || rating) >= n ? "text-star" : "text-edge-2 hover:text-star/50")}
              >
                ★
              </button>
            ))}
          </div>
          {rating > 0 && (
            <div className="mt-4 space-y-2.5">
              <label className="block">
                <span className="sr-only">Your review</span>
                <textarea
                  required
                  minLength={10}
                  maxLength={600}
                  rows={3}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={rating >= 4 ? "What did you like about the edit?" : "What should we do better?"}
                  className="ke-field block h-auto resize-none py-2.5"
                />
              </label>
              <div className="flex gap-2">
                <input
                  required
                  minLength={2}
                  maxLength={40}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-label="Name to show"
                  placeholder="Name, e.g. Priya S."
                  className="ke-field h-10 flex-1 px-3"
                />
                <input
                  maxLength={40}
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  aria-label="What you make (optional)"
                  placeholder="What you make"
                  className="ke-field h-10 flex-1 px-3"
                />
              </div>
              <label className="flex items-start gap-2.5 text-[12.5px] leading-snug text-fog">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--color-volt)]" />
                KivoEdit can show this review on its website with the name above.
              </label>
              {photo && consent && <PhotoChoice photo={photo} checked={showPhoto} onChange={setShowPhoto} compact />}
              {error && (
                <p role="alert" className="text-[13px] text-[#b91c1c]">
                  {error}
                </p>
              )}
              <Button type="submit" size="sm" className="w-full" disabled={state === "sending"}>
                {state === "sending" && <Spinner />} Send review
              </Button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
