"use client";
import { useState } from "react";
import { api } from "@/lib/client-api";
import { IconCheck, IconCopy } from "../icons";
import { Button, Spinner, cx } from "../ui";

interface Row {
  id: string;
  rating: number;
  body: string;
  displayName: string;
  role: string | null;
  consent: boolean;
  status: string;
  source: string;
  sourceUrl: string | null;
  avatarUrl: string | null;
  createdAt: string;
}

const TONE: Record<string, string> = { pending: "bg-night-4 text-snow", approved: "bg-success/15 text-success", hidden: "bg-night-4 text-fog" };
const SOURCES = ["WhatsApp", "Email", "X", "Instagram", "TikTok", "LinkedIn", "Other"];
// 16px on phones (no iOS focus zoom), 14px from sm up.
const field = "h-11 w-full rounded-xl border border-edge-2 bg-white px-3 text-[16px] text-snow outline-none placeholder:text-faint focus:border-snow/50 sm:text-[14px]";
const EMPTY = { rating: 5, body: "", displayName: "", role: "", source: "WhatsApp", sourceUrl: "", photoUrl: "", confirm: false };

function ShareLink({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex flex-col gap-3 rounded-[20px] border border-edge bg-white p-5 shadow-soft sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-bold text-snow">Ask your users for a review</p>
        <p className="mt-0.5 text-[13.5px] text-fog">Send this link to people who made a video. They also get asked after they download one.</p>
        <code className="mt-2 block truncate rounded-lg bg-night-3 px-3 py-2 font-mono text-[12.5px] text-snow">{url}</code>
      </div>
      <Button
        variant="outline"
        size="sm"
        className="rounded-full"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }}
      >
        {done ? <IconCheck className="size-4 text-snow" /> : <IconCopy className="size-4" />} {done ? "Copied" : "Copy link"}
      </Button>
    </div>
  );
}

function AddReview({ onAdded }: { onAdded: () => void }) {
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f, v: string | number | boolean) => setF((s) => ({ ...s, [k]: v }));
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        setBusy(true);
        try {
          await api("/api/admin/reviews", { body: f });
          setF(EMPTY);
          onAdded();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Couldn't add it.");
        } finally {
          setBusy(false);
        }
      }}
      className="rounded-[20px] border border-edge bg-white p-5 shadow-soft"
    >
      <p className="text-[15px] font-bold text-snow">Add a real review you received</p>
      <p className="mt-0.5 text-[13.5px] text-fog">Paste their exact words from WhatsApp, email or a post. Only with their permission.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <input required minLength={2} maxLength={40} value={f.displayName} onChange={(e) => set("displayName", e.target.value)} placeholder="Their name, e.g. Priya S." className={field} />
        <input maxLength={40} value={f.role} onChange={(e) => set("role", e.target.value)} placeholder="What they make (optional)" className={field} />
        <select value={f.source} onChange={(e) => set("source", e.target.value)} className={field} aria-label="Where you got it">
          {SOURCES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select value={f.rating} onChange={(e) => set("rating", Number(e.target.value))} className={field} aria-label="Stars">
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {"★".repeat(n)} ({n})
            </option>
          ))}
        </select>
        <textarea required minLength={10} maxLength={600} rows={3} value={f.body} onChange={(e) => set("body", e.target.value)} placeholder="Their review, word for word" className="rounded-xl border border-edge-2 bg-white px-3 py-2.5 text-[16px] text-snow outline-none placeholder:text-faint focus:border-snow/50 sm:col-span-2 sm:text-[14px]" />
        <input type="url" maxLength={300} value={f.sourceUrl} onChange={(e) => set("sourceUrl", e.target.value)} placeholder="Link to the original post (optional)" className={field} aria-label="Link to the original post (optional)" />
        <input type="url" maxLength={500} value={f.photoUrl} onChange={(e) => set("photoUrl", e.target.value)} placeholder="Their photo URL, with permission (optional)" className={field} aria-label="Their photo URL, only with their permission (optional)" />
      </div>
      <label className="mt-3 flex items-start gap-2.5 text-[13px] leading-snug text-fog">
        <input type="checkbox" required checked={f.confirm} onChange={(e) => set("confirm", e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[#0c0c0c]" />
        These are this person&apos;s real words, and they agreed to have them (and their photo, if added) shown on the website.
      </label>
      {error && <p className="mt-2 text-[13px] text-danger">{error}</p>}
      <Button type="submit" size="sm" className="mt-4 rounded-full" disabled={busy}>
        {busy && <Spinner />} Add review
      </Button>
    </form>
  );
}

export function AdminReviews({ initial, shareUrl }: { initial: Row[]; shareUrl: string }) {
  const [rows, setRows] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);

  const reload = async () => {
    const r = await api<{ reviews: Array<Row & { createdAt: string }> }>("/api/admin/reviews");
    setRows(r.reviews);
  };
  const set = async (id: string, status: "approved" | "hidden" | "pending") => {
    setBusy(id);
    try {
      await api(`/api/admin/reviews/${id}`, { method: "PATCH", body: { status } });
      setRows((rs) => rs.map((r) => (r.id === id ? { ...r, status } : r)));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-8">
      <h1 className="text-[32px] font-medium leading-[1.05] tracking-[-0.035em] text-snow sm:text-[40px]">
        <span className="accent">Reviews</span>
      </h1>
      <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-fog">
        Approve every genuine review, good or bad. Hide only spam, abuse or personal details: picking reviews by star rating is review suppression,
        which consumer law forbids. Only reviews with permission to show can appear on the site.
      </p>
      <div className="mt-8 grid gap-4">
        <ShareLink url={shareUrl} />
        <AddReview onAdded={reload} />
      </div>
      <ul className="mt-8 space-y-3">
        {rows.length === 0 && <li className="text-sm text-fog">No reviews yet.</li>}
        {rows.map((r) => (
          <li key={r.id} className="rounded-2xl border border-edge bg-white p-5 shadow-soft">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[15px] tracking-[2px] text-snow">
                {"★".repeat(r.rating)}
                <span className="text-edge-2">{"★".repeat(5 - r.rating)}</span>
              </span>
              <span className={cx("rounded-md px-2 py-0.5 text-[11px] font-semibold", TONE[r.status] ?? TONE.hidden)}>{r.status}</span>
              <span className="rounded-md bg-night-4 px-2 py-0.5 text-[11px] font-semibold text-snow">{r.source === "app" ? "In the app" : `via ${r.source}`}</span>
              {!r.consent && <span className="rounded-md bg-night-4 px-2 py-0.5 text-[11px] font-semibold text-fog">private (no permission)</span>}
              <span className="ml-auto text-[12px] text-faint">{String(r.createdAt).slice(0, 16).replace("T", " ")} UTC</span>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-snow">“{r.body}”</p>
            <p className="mt-2 flex items-center gap-2 text-[13px] text-fog">
              {r.avatarUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.avatarUrl} alt="" width={24} height={24} referrerPolicy="no-referrer" className="size-6 rounded-full object-cover" />
              )}
              {r.displayName}
              {r.role ? ` · ${r.role}` : ""}
              {r.sourceUrl && (
                <>
                  {" · "}
                  <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-snow underline">
                    original
                  </a>
                </>
              )}
            </p>
            <div className="mt-4 flex gap-2">
              {r.status !== "approved" && (
                <button type="button" disabled={busy === r.id || !r.consent} onClick={() => set(r.id, "approved")} className="h-9 rounded-full bg-volt px-4 text-[13px] font-semibold text-white disabled:opacity-40">
                  Approve
                </button>
              )}
              {r.status !== "hidden" && (
                <button type="button" disabled={busy === r.id} onClick={() => set(r.id, "hidden")} className="h-9 rounded-full border border-edge-2 px-4 text-[13px] font-semibold text-snow disabled:opacity-40">
                  Hide
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
