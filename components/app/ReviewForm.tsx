"use client";
import { useState } from "react";
import { api } from "@/lib/client-api";
import { Button, Spinner, cx } from "../ui";

/** A checkbox row for review forms: "show my account photo", with the photo itself so people see what they share. */
export function PhotoChoice({ photo, checked, onChange, compact }: { photo: string; checked: boolean; onChange: (v: boolean) => void; compact?: boolean }) {
  return (
    <label className={cx("flex items-center gap-3 leading-snug text-fog", compact ? "text-[12.5px]" : "rounded-2xl bg-night-3 p-3.5 text-[13.5px]")}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 shrink-0 accent-[#0c0c0c]" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photo}
        alt=""
        width={28}
        height={28}
        referrerPolicy="no-referrer"
        onError={(e) => (e.currentTarget.style.display = "none")}
        className={cx("size-7 shrink-0 rounded-full object-cover ring-2 ring-white transition", !checked && "opacity-40 grayscale")}
      />
      Show my profile photo next to it.
    </label>
  );
}

/** Full-page review form (the shareable /review link). Every rating is accepted; showing it publicly needs the box ticked. */
export function ReviewForm({
  initialName = "",
  photo = null,
  initial,
}: {
  initialName?: string;
  /** The account photo (Google sign-in), if there is one. */
  photo?: string | null;
  initial?: { rating: number; body: string; displayName: string; role: string | null; consent: boolean; avatarUrl: string | null } | null;
}) {
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [body, setBody] = useState(initial?.body ?? "");
  const [name, setName] = useState(initial?.displayName ?? initialName);
  const [role, setRole] = useState(initial?.role ?? "");
  const [consent, setConsent] = useState(initial?.consent ?? true);
  const [showPhoto, setShowPhoto] = useState(initial ? Boolean(initial.avatarUrl) : true);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  if (state === "done") {
    return (
      <div className="text-center">
        <p className="text-[28px] font-extrabold tracking-[-0.035em] text-snow">Thank you!</p>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-fog">{consent ? "We read every review. Yours will appear on editmax.video once it's checked." : "We read every review. Yours stays private, as you asked."}</p>
      </div>
    );
  }

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!rating) return setError("Pick a star rating first.");
        setError(null);
        setState("sending");
        try {
          await api("/api/reviews", { body: { rating, body, displayName: name, role: role || undefined, consent, showPhoto: Boolean(photo) && showPhoto } });
          setState("done");
        } catch (err) {
          setError(err instanceof Error ? err.message : "Couldn't send that. Try again.");
          setState("idle");
        }
      }}
      className="space-y-4"
    >
      <div className="flex justify-center gap-1.5" role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onMouseEnter={() => setHover(n)}
            onClick={() => setRating(n)}
            className={cx("text-[40px] leading-none transition", (hover || rating) >= n ? "text-snow" : "text-edge-2 hover:text-snow/40")}
          >
            ★
          </button>
        ))}
      </div>
      <label className="block">
        <span className="text-[14px] font-bold text-snow">Your review</span>
        <textarea
          required
          minLength={10}
          maxLength={600}
          rows={4}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="What did you make, and how did EditMax do?"
          className="mt-1.5 block w-full resize-none rounded-2xl border border-edge-2 bg-white px-4 py-3 text-[16px] text-snow outline-none placeholder:text-faint focus:border-snow/50 focus:ring-4 focus:ring-black/[0.06]"
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-[14px] font-bold text-snow">Name to show</span>
          <input required minLength={2} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Priya S." className="mt-1.5 h-12 w-full rounded-2xl border border-edge-2 px-4 text-[16px] outline-none placeholder:text-faint focus:border-snow/50" />
        </label>
        <label className="block">
          <span className="text-[14px] font-bold text-snow">What you make</span>
          <input maxLength={40} value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Fitness creator" className="mt-1.5 h-12 w-full rounded-2xl border border-edge-2 px-4 text-[16px] outline-none placeholder:text-faint focus:border-snow/50" />
        </label>
      </div>
      <label className="flex items-start gap-3 rounded-2xl bg-night-3 p-3.5 text-[13.5px] leading-snug text-fog">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[#0c0c0c]" />
        EditMax can show this review on its website with the name above.
      </label>
      {photo && consent && <PhotoChoice photo={photo} checked={showPhoto} onChange={setShowPhoto} />}
      {error && (
        <p role="alert" className="text-[14px] text-danger">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" className="h-12 w-full rounded-full text-[16px] font-bold" disabled={state === "sending"}>
        {state === "sending" && <Spinner />} Send review
      </Button>
    </form>
  );
}
