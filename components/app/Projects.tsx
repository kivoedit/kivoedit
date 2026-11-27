"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api } from "@/lib/client-api";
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
  draft: { label: "Draft", cls: "bg-white/90 text-fog backdrop-blur-md" },
  queued: { label: "Queued", cls: "bg-white/90 text-snow backdrop-blur-md", live: true },
  processing: { label: "Editing", cls: "bg-white/90 text-snow backdrop-blur-md", live: true },
  failed: { label: "Failed", cls: "bg-white/90 text-danger backdrop-blur-md" },
};

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
// Fixed locale and time zone so the server and the browser print the same text (no hydration mismatch).
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export function ProjectGrid({ items, empty }: { items: ProjectCardData[]; empty?: React.ReactNode }) {
  if (!items.length) return <>{empty}</>;
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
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
      <Link href={`/app/p/${p.id}`} className="block rounded-[20px] outline-none focus-visible:ring-2 focus-visible:ring-snow focus-visible:ring-offset-2 focus-visible:ring-offset-canvas">
        <div className="relative aspect-[9/14] overflow-hidden rounded-[20px] bg-night-4 shadow-[0_1px_2px_rgb(14_26_51/0.05),0_18px_32px_-24px_rgb(20_70_150/0.55)] ring-1 ring-[rgb(14_26_51/0.06)] transition duration-300 ease-out group-hover:-translate-y-0.5 group-hover:shadow-[0_1px_2px_rgb(14_26_51/0.06),0_26px_40px_-22px_rgb(20_70_150/0.6)]">
          {p.thumbUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.thumbUrl} alt="" loading="lazy" decoding="async" className="size-full object-cover transition duration-500 ease-out group-hover:scale-[1.03]" />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-2.5 bg-[linear-gradient(165deg,#f7fbff,#e6f0fb)] text-center">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-white text-snow ring-1 ring-edge">
                <IconFilm className="size-5" />
              </span>
              <span className="font-label px-3 text-[12px] text-fog">{p.status === "draft" ? "Add clips to start" : p.status === "failed" ? "Open to try again" : "Editing your video"}</span>
            </div>
          )}
          {st && (
            <span className={cx("font-label absolute left-2.5 top-2.5 z-[2] inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold shadow-[0_4px_12px_-6px_rgb(0_0_0/0.4)] backdrop-blur", st.cls)}>
              {st.live && <span className="size-1.5 animate-blink rounded-full bg-snow" />}
              {st.label}
            </span>
          )}
          {p.duration ? <span className="font-label absolute bottom-2.5 right-2.5 z-[2] rounded-md bg-white/90 px-1.5 py-0.5 text-[11.5px] font-semibold tabular-nums text-ink backdrop-blur">{clock(p.duration)}</span> : null}
        </div>
        <p className="mt-2.5 truncate text-[14px] font-semibold text-snow">{p.title}</p>
        <p className="font-label mt-0.5 text-[12.5px] text-faint">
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
        className="absolute right-2 top-2 z-[3] flex size-9 items-center justify-center rounded-full bg-white/90 text-danger opacity-0 shadow backdrop-blur transition hover:bg-danger hover:text-white focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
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
      <div className="card mx-auto mt-10 max-w-md rounded-[28px] px-8 py-12 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-night-4 text-snow">
          <IconFilm className="size-6" />
        </span>
        <p className="mt-5 text-[20px] font-bold tracking-[-0.02em] text-snow">No videos yet</p>
        <p className="mx-auto mt-2 max-w-xs text-[15px] leading-relaxed text-fog">Drop your raw clips and KivoEdit cuts, captions and scores them in about two minutes.</p>
        <Link href="/app" className="btn-glow font-label mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-volt px-5 text-[14.5px] font-semibold text-white">
          <IconPlus className="size-4" /> Make your first video
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative block sm:w-72">
          <span className="sr-only">Search your videos</span>
          <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your videos"
            className="h-11 w-full rounded-full border border-edge-2 bg-white pl-10 pr-10 text-[16px] text-snow outline-none transition placeholder:text-faint focus:bg-white focus:ring-2 focus:ring-snow/20 sm:text-[14.5px] [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-fog transition hover:bg-night-3 hover:text-snow">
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
              className={cx(
                "font-label inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13.5px] font-medium transition",
                filter === f.id ? "border-snow bg-snow text-white" : "border-edge-2 bg-white text-fog hover:border-snow/30 hover:text-snow",
              )}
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
            <div className="py-16 text-center">
              <p className="text-[17px] font-semibold text-snow">Nothing matches that</p>
              <p className="mt-1.5 text-[14.5px] text-fog">Try another name, or show all your videos.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setFilter("all");
                }}
                className="font-label mt-5 inline-flex h-10 items-center rounded-full border border-edge-2 bg-white px-4 text-[14px] font-semibold text-snow transition hover:bg-black/[0.05]"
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
