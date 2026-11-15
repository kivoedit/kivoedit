"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client-api";
import { IconFilm, IconTrash } from "../icons";
import { cx } from "../ui";

export interface ProjectCardData {
  id: string;
  title: string;
  status: string;
  updatedAt: string;
  thumbUrl: string | null;
}

const STATUS: Record<string, { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "bg-white/10 text-snow/70" },
  queued: { label: "Queued", cls: "bg-volt/20 text-volt" },
  processing: { label: "Editing", cls: "bg-volt/20 text-volt" },
  ready: { label: "Ready", cls: "bg-snow text-ink" },
  failed: { label: "Failed", cls: "bg-danger/20 text-[#ff8a8e]" },
};

export function ProjectGrid({ items, empty }: { items: ProjectCardData[]; empty?: React.ReactNode }) {
  if (!items.length) return <>{empty}</>;
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((p) => (
        <ProjectCard key={p.id} p={p} />
      ))}
    </div>
  );
}

function ProjectCard({ p }: { p: ProjectCardData }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const st = STATUS[p.status] ?? STATUS.draft!;
  return (
    <div className="group relative">
      <Link href={`/app/p/${p.id}`} className="block">
        <div className="relative aspect-[9/14] overflow-hidden rounded-2xl border border-edge bg-night-3 transition group-hover:border-edge-2">
          {p.thumbUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.thumbUrl} alt="" loading="lazy" decoding="async" className="size-full object-cover transition duration-500 group-hover:scale-[1.04]" />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-2 bg-[radial-gradient(70%_50%_at_50%_35%,rgb(190_206_22/0.12),transparent_70%),linear-gradient(160deg,#16180f,#0b0c09)] text-center">
              <span className="flex size-10 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-volt">
                <IconFilm className="size-5" />
              </span>
              <span className="px-3 text-[11px] text-fog">
                {p.status === "draft" ? "Add clips to start" : p.status === "failed" ? "Open to retry" : "Editing…"}
              </span>
            </div>
          )}
          <span className={cx("absolute left-2 top-2 z-[2] rounded-full px-2 py-0.5 text-[11px] font-medium backdrop-blur", st.cls)}>
            {(p.status === "processing" || p.status === "queued") && <span className="mr-1 inline-block size-1.5 animate-blink rounded-full bg-volt" />}
            {st.label}
          </span>
        </div>
        <p className="mt-2 truncate text-sm">{p.title}</p>
        {/* Fixed locale + time zone so server and browser render the same text (no hydration mismatch). */}
        <p className="text-xs text-fog">{new Date(p.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</p>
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
        className="absolute right-2 top-2 z-[3] flex size-8 items-center justify-center rounded-full bg-black/60 text-white opacity-0 backdrop-blur transition hover:bg-black/80 focus:opacity-100 group-hover:opacity-100"
      >
        <IconTrash className="size-4" />
      </button>
    </div>
  );
}
