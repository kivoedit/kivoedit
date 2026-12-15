"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api } from "@/lib/client-api";
import { Kivo } from "../brand/Kivo";
import { IconFilm, IconPlus, IconSearch, IconTrash, IconX } from "../icons";
import { cx } from "../ui";

export interface ProjectCardData {
  id: string;
  title: string;
  status: string;
  updatedAt: string;
  thumbUrl: string | null;
  /** Length (seconds) and shape of the current version, once there is one. */
  duration?: number | null;
  aspect?: string | null;
}

/** "Ready" is the normal state, so it gets no badge: only states that need attention are called out. */
const STATUS: Record<string, { label: string; cls: string; live?: boolean }> = {
  draft: { label: "Draft", cls: "bg-white/95 text-fog" },
  queued: { label: "Queued", cls: "bg-white/95 text-volt", live: true },
  processing: { label: "Editing", cls: "bg-white/95 text-volt", live: true },
  failed: { label: "Failed", cls: "bg-white/95 text-[#b91c1c]" },
};

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
// Fixed locale and time zone so the server and the browser print the same text (no hydration mismatch).
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export function ProjectGrid({ items, empty }: { items: ProjectCardData[]; empty?: React.ReactNode }) {
  if (!items.length) return <>{empty}</>;
  return (
    <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((p) => (
        <ProjectCard key={p.id} p={p} />
      ))}
    </div>
  );
}

function ProjectCard({ p }: { p: ProjectCardData }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const st = STATUS[p.status];
  return (
    <div className={cx("group relative", busy && "pointer-events-none opacity-50")}>
      <Link href={`/app/p/${p.id}`} className="block rounded-[22px] outline-none focus-visible:ring-2 focus-visible:ring-volt focus-visible:ring-offset-4 focus-visible:ring-offset-white">
        <div className="relative aspect-[9/14] overflow-hidden rounded-[22px] bg-night-4 shadow-[0_1px_2px_rgb(21_26_58/0.05),0_18px_32px_-24px_rgb(21_26_58/0.45)] ring-1 ring-[rgb(21_26_58/0.06)] transition duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1 group-hover:shadow-[0_1px_2px_rgb(21_26_58/0.06),0_28px_44px_-24px_rgb(21_26_58/0.5)]">
          {p.thumbUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.thumbUrl} alt="" loading="lazy" decoding="async" className="size-full object-cover transition duration-500 ease-out group-hover:scale-[1.03]" />
          ) : (
            <div className="knit flex size-full flex-col items-center justify-center gap-2.5 bg-surface text-center">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-white text-volt shadow-[0_6px_16px_-10px_rgb(21_26_58/0.4)] ring-1 ring-edge">
                <IconFilm className="size-5" />
              </span>
              <span className="px-3 text-[12.5px] text-fog">{p.status === "draft" ? "Add clips to start" : p.status === "failed" ? "Open to try again" : "Editing your video"}</span>
            </div>
          )}
          {st && (
            <span className={cx("absolute left-2.5 top-2.5 z-[2] inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-semibold shadow-[0_4px_12px_-6px_rgb(21_26_58/0.45)]", st.cls)}>
              {st.live && <span aria-hidden className="ke-live-dot" />}
              {st.label}
            </span>
          )}
          {p.duration ? <span className="absolute bottom-2.5 right-2.5 z-[2] rounded-[7px] bg-white/95 px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-ink">{clock(p.duration)}</span> : null}
        </div>
        <p className="mt-3 truncate text-[14.5px] font-semibold text-snow">{p.title}</p>
        <p className="mt-0.5 text-[12.5px] text-faint">
          {day(p.updatedAt)}
          {p.aspect ? ` · ${p.aspect}` : ""}
        </p>
      </Link>
      <button
        type="button"
        aria-label={`Delete ${p.title}`}
        disabled={busy}
        onClick={async () => {
          if (!confirm(`Delete “${p.title}”? Its clips and videos will be removed permanently.`)) return;
          setBusy(true);
          try {
            await api(`/api/projects/${p.id}`, { method: "DELETE" });
            router.refresh();
          } catch (e) {
            alert(e instanceof Error ? e.message : "Couldn't delete");
            setBusy(false);
          }
        }}
        className="ke-hit absolute right-2 top-2 z-[3] flex size-9 items-center justify-center rounded-full bg-white/95 text-fog opacity-0 shadow-[0_4px_12px_-6px_rgb(21_26_58/0.45)] transition hover:bg-danger hover:text-white focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
      >
        <IconTrash className="size-4" />
      </button>
    </div>
  );
}

const FILTERS = [
  { id: "all", label: "All", match: () => true },
  { id: "ready", label: "Ready", match: (s: string) => s === "ready" },
  { id: "active", label: "In progress", match: (s: string) => s === "queued" || s === "processing" },
  { id: "attention", label: "Needs attention", match: (s: string) => s === "failed" || s === "draft" },
] as const;
type FilterId = (typeof FILTERS)[number]["id"];

/** The projects page: find a video by name or by state. Filtering happens in the browser on the list already loaded. */
export function ProjectsBrowser({ items, initialQuery = "" }: { items: ProjectCardData[]; initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<FilterId>("all");
  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.id, items.filter((p) => f.match(p.status)).length])) as Record<FilterId, number>, [items]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const f = FILTERS.find((x) => x.id === filter)!;
    return items.filter((p) => f.match(p.status) && (!q || p.title.toLowerCase().includes(q)));
  }, [items, query, filter]);

  if (!items.length) {
    return (
      <div className="ke-card knit mx-auto mt-10 flex max-w-md flex-col items-center rounded-[28px] px-8 py-12 text-center">
        <Kivo mood="wave" size={96} nap={false} />
        <p className="ke-title mt-5 text-[24px]">No videos yet</p>
        <p className="mx-auto mt-2 max-w-xs text-[15px] leading-relaxed text-fog">Drop your raw clips and KivoEdit cuts, captions and scores them for you. Every video you make lives here.</p>
        <Link href="/app" className="btn-glow mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-volt px-5 text-[14.5px] font-semibold text-white">
          <IconPlus className="size-4" /> Make your first video
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative block sm:w-80">
          <span className="sr-only">Search your videos</span>
          <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your videos"
            className="ke-field rounded-full pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="ke-icon-btn ke-hit absolute right-1.5 top-1/2 size-8 -translate-y-1/2 rounded-full">
              <IconX className="size-3.5" />
            </button>
          )}
        </label>
        <div role="radiogroup" aria-label="Show" className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
          {FILTERS.filter((f) => f.id === "all" || counts[f.id] > 0).map((f) => (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={filter === f.id}
              onClick={() => setFilter(f.id)}
              className="ke-chip h-10 px-4 text-[13.5px]"
            >
              {f.label}
              <span className={cx("tabular-nums", filter === f.id ? "text-white/70" : "text-faint")}>{counts[f.id]}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="mt-7">
        <ProjectGrid
          items={shown}
          empty={
            <div className="flex flex-col items-center py-16 text-center">
              <Kivo mood="think" size={72} nap={false} />
              <p className="mt-4 text-[17px] font-semibold text-snow">Nothing matches that</p>
              <p className="mt-1.5 text-[14.5px] text-fog">Try another name, or show all your videos.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setFilter("all");
                }}
                className="mt-5 inline-flex h-10 items-center rounded-full border border-edge-2 bg-white px-4 text-[14px] font-semibold text-snow transition hover:bg-surface"
              >
                Show all
              </button>
            </div>
          }
        />
      </div>
    </>
  );
}
