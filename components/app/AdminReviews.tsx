"use client";
import { useState } from "react";
import { api } from "@/lib/client-api";
import { IconCheck, IconCopy } from "../icons";
import { Button, PageHeader, Spinner, cx } from "../ui";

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

const TONE: Record<string, string> = { pending: "ke-pill-quiet text-snow", approved: "ke-pill-blue", hidden: "ke-pill-quiet" };
const SOURCES = ["WhatsApp", "Email", "X", "Instagram", "TikTok", "LinkedIn", "Other"];
// 16px on phones (no iOS focus zoom), 14px from sm up.
const field = "ke-field";
const EMPTY = { rating: 5, body: "", displayName: "", role: "", source: "WhatsApp", sourceUrl: "", photoUrl: "", confirm: false };

function ShareLink({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="ke-card flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="ke-h2 text-[17px]">Ask your users for a review</p>
        <p className="mt-0.5 text-[13.5px] text-fog">Send this link to people who made a video. They also get asked after they download one.</p>
        <code className="mt-2.5 block truncate rounded-[10px] bg-surface px-3 py-2 font-mono text-[12.5px] text-snow ring-1 ring-edge">{url}</code>
      </div>
      <Button
        variant="outline"
        size="sm"
        className="shrink-0"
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
      className="ke-card p-5"
    >
      <p className="ke-h2 text-[17px]">Add a real review you received</p>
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
        <textarea required minLength={10} maxLength={600} rows={3} value={f.body} onChange={(e) => set("body", e.target.value)} placeholder="Their review, word for word" className="ke-field h-auto py-2.5 sm:col-span-2" />
        <input type="url" maxLength={300} value={f.sourceUrl} onChange={(e) => set("sourceUrl", e.target.value)} placeholder="Link to the original post (optional)" className={field} aria-label="Link to the original post (optional)" />
        <input type="url" maxLength={500} value={f.photoUrl} onChange={(e) => set("photoUrl", e.target.value)} placeholder="Their photo URL, with permission (optional)" className={field} aria-label="Their photo URL, only with their permission (optional)" />
      </div>
      <label className="mt-3 flex items-start gap-2.5 text-[13px] leading-snug text-fog">
        <input type="checkbox" required checked={f.confirm} onChange={(e) => set("confirm", e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--color-volt)]" />
        These are this person&apos;s real words, and they agreed to have them (and their photo, if added) shown on the website.
      </label>
      {error && (
        <p role="alert" className="mt-2 text-[13px] text-[#b91c1c]">
          {error}
        </p>
      )}
      <Button type="submit" size="sm" className="mt-4" disabled={busy}>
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
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-10">
      <PageHeader
        kicker="Admin"
        title="Reviews"
        sub="Approve every genuine review, good or bad. Hide only spam, abuse or personal details: picking reviews by star rating is review suppression, which consumer law forbids. Only reviews with permission to show can appear on the site."
      />
      <div className="mt-8 grid gap-4">
        <ShareLink url={shareUrl} />
        <AddReview onAdded={reload} />
      </div>
      <h2 className="ke-h2 mt-10">
        All reviews <span className="text-[15px] font-medium tabular-nums text-faint">{rows.length}</span>
      </h2>
      <ul className="mt-4 space-y-3">
        {rows.length === 0 && <li className="ke-card p-6 text-center text-[14px] text-fog">No reviews yet. Share the link above with people who made a video.</li>}
        {rows.map((r) => (
          <li key={r.id} className="ke-card p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[15px] tracking-[2px] text-star">
                {"★".repeat(r.rating)}
                <span className="text-edge-2">{"★".repeat(5 - r.rating)}</span>
              </span>
              <span className={cx("ke-pill h-6 px-2 text-[11px] capitalize", TONE[r.status] ?? TONE.hidden)}>{r.status}</span>
              <span className="ke-pill ke-pill-quiet h-6 px-2 text-[11px] text-snow">{r.source === "app" ? "In the app" : `via ${r.source}`}</span>
              {!r.consent && <span className="ke-pill ke-pill-quiet h-6 px-2 text-[11px]">private (no permission)</span>}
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
                  <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-volt underline">
                    original
                  </a>
                </>
              )}
            </p>
            <div className="mt-4 flex gap-2 border-t border-edge pt-4">
              {r.status !== "approved" && (
                <button type="button" disabled={busy === r.id || !r.consent} onClick={() => set(r.id, "approved")} className="btn-glow inline-flex h-10 items-center gap-2 rounded-[12px] bg-volt px-4 text-[13.5px] font-semibold text-white disabled:opacity-40">
                  {busy === r.id && <Spinner className="size-3.5" />} Approve
                </button>
              )}
              {r.status !== "hidden" && (
                <button type="button" disabled={busy === r.id} onClick={() => set(r.id, "hidden")} className="inline-flex h-10 items-center rounded-[12px] border border-edge-2 bg-white px-4 text-[13.5px] font-semibold text-snow transition hover:bg-surface disabled:opacity-40">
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
