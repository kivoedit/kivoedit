"use client";
import { useEffect, useState } from "react";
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
    <div role="dialog" aria-label="Rate KivoEdit" className="absolute bottom-4 right-4 z-30 w-[min(360px,calc(100%-2rem))] rounded-[22px] border border-edge bg-white/95 p-5 text-left shadow-lift backdrop-blur-xl">
      <button type="button" onClick={dismiss} aria-label="Close" className="absolute right-3 top-3 flex size-8 items-center justify-center rounded-full text-faint transition hover:bg-night-3 hover:text-snow">
        <IconX className="size-4" />
      </button>
      {state === "done" ? (
        <div className="pr-6">
          <p className="text-[17px] font-extrabold tracking-[-0.02em] text-snow">Thank you!</p>
          <p className="mt-1.5 text-[14px] leading-relaxed text-fog">{consent ? "We read every review. Yours will show on the site once it's approved." : "We read every review. It stays private, as you asked."}</p>
          <Button size="sm" variant="outline" className="mt-4 rounded-full" onClick={onClose}>
            Close
          </Button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <p className="pr-8 text-[17px] font-extrabold tracking-[-0.02em] text-snow">How did KivoEdit do?</p>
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
                className={cx("text-[30px] leading-none transition", (hover || rating) >= n ? "text-star" : "text-edge-2 hover:text-star/50")}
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
                  className="block w-full resize-none rounded-2xl border border-edge-2 bg-white px-3.5 py-2.5 text-[16px] text-snow outline-none placeholder:text-faint focus:border-snow/50 focus:ring-4 focus:ring-black/[0.06]"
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
                  className="h-10 min-w-0 flex-1 rounded-xl border border-edge-2 px-3 text-[16px] outline-none placeholder:text-faint focus:border-snow/50"
                />
                <input
                  maxLength={40}
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  aria-label="What you make (optional)"
                  placeholder="What you make"
                  className="h-10 min-w-0 flex-1 rounded-xl border border-edge-2 px-3 text-[16px] outline-none placeholder:text-faint focus:border-snow/50"
                />
              </div>
              <label className="flex items-start gap-2.5 text-[12.5px] leading-snug text-fog">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[#0c0c0c]" />
                KivoEdit can show this review on its website with the name above.
              </label>
              {photo && consent && <PhotoChoice photo={photo} checked={showPhoto} onChange={setShowPhoto} compact />}
              {error && (
                <p role="alert" className="text-[13px] text-danger">
                  {error}
                </p>
              )}
              <Button type="submit" size="sm" className="w-full rounded-full" disabled={state === "sending"}>
                {state === "sending" && <Spinner />} Send review
              </Button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
