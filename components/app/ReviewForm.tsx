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

/** Crops the picked image to a centred square and shrinks it to a small JPEG, so the review stores a few kilobytes. */
async function squarePhoto(file: File, size = 160): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("That file isn't a photo we can read. Try a JPG or PNG."));
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const g = canvas.getContext("2d");
    if (!g) throw new Error("Your browser couldn't prepare the photo.");
    g.imageSmoothingQuality = "high";
    g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The profile photo next to a review: your account photo, or one you upload. Shown only while the box is ticked. */
function PhotoPicker({ photo, onPhoto, show, onShow }: { photo: string | null; onPhoto: (p: string | null) => void; show: boolean; onShow: (v: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="rounded-2xl bg-night-3 p-3.5">
      <div className="flex items-center gap-3">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" width={48} height={48} referrerPolicy="no-referrer" className={cx("size-12 shrink-0 rounded-full object-cover ring-2 ring-white transition", !show && "opacity-40 grayscale")} />
        ) : (
          <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white text-[18px] text-faint ring-1 ring-edge">
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.6">
              <circle cx="12" cy="9" r="3.6" />
              <path d="M5 19.5c1.4-3.2 4-4.8 7-4.8s5.6 1.6 7 4.8" strokeLinecap="round" />
            </svg>
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold text-snow">Profile photo</p>
          <p className="text-[12.5px] leading-snug text-faint">Optional. Reviews with a real photo get more trust.</p>
        </div>
        <label className={cx("inline-flex h-9 shrink-0 cursor-pointer items-center rounded-full border border-edge-2 bg-white px-3.5 text-[13px] font-semibold text-snow transition hover:bg-surface", busy && "pointer-events-none opacity-60")}>
          {busy ? <Spinner className="size-3.5" /> : photo ? "Change" : "Upload"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setErr(null);
              setBusy(true);
              try {
                onPhoto(await squarePhoto(file));
                onShow(true);
              } catch (x) {
                setErr(x instanceof Error ? x.message : "Couldn't use that photo.");
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
      </div>
      {photo && (
        <label className="mt-3 flex items-center gap-2.5 text-[13px] leading-snug text-fog">
          <input type="checkbox" checked={show} onChange={(e) => onShow(e.target.checked)} className="size-4 shrink-0 accent-[#0c0c0c]" />
          Show this photo next to my review.
        </label>
      )}
      {err && (
        <p role="alert" className="mt-2 text-[13px] text-danger">
          {err}
        </p>
      )}
    </div>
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
  // The photo to show: one they uploaded earlier (kept when they edit), else the account photo.
  const [picked, setPicked] = useState<string | null>(initial?.avatarUrl ?? photo ?? null);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  if (state === "done") {
    return (
      <div className="text-center">
        <p className="font-display text-[28px] font-bold tracking-[-0.03em] text-snow">Thank you!</p>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-fog">{consent ? "We read every review. Yours will appear on kivoedit.com once it's checked." : "We read every review. Yours stays private, as you asked."}</p>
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
          const uploaded = picked?.startsWith("data:") ? picked : undefined;
          await api("/api/reviews", { body: { rating, body, displayName: name, role: role || undefined, consent, showPhoto: Boolean(picked) && showPhoto, photo: uploaded } });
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
            className={cx("text-[40px] leading-none transition", (hover || rating) >= n ? "text-star" : "text-edge-2 hover:text-star/50")}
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
          placeholder="What did you make, and how did KivoEdit do?"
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
        KivoEdit can show this review on its website with the name above.
      </label>
      {consent && <PhotoPicker photo={picked} onPhoto={setPicked} show={showPhoto} onShow={setShowPhoto} />}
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
