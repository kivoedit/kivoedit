import type { Metadata } from "next";
import Link from "next/link";
import { ProjectsBrowser } from "@/components/app/Projects";
import { IconPlus } from "@/components/icons";
import { requireSession } from "@/lib/page-auth";
import { projectCards } from "@/lib/projects";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await requireSession("/app/projects");
  // The top bar search lands here with ?q=.
  const q = ((await searchParams).q ?? "").slice(0, 100);
  const items = await projectCards(session.user.id, 300);
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-medium leading-[1.05] tracking-[-0.035em] text-snow sm:text-[42px]">
            Your <span className="accent">projects</span>
          </h1>
          <p className="mt-1.5 text-[15px] text-fog">{items.length ? `${items.length} video${items.length > 1 ? "s" : ""}` : "Your finished videos will live here."}</p>
        </div>
        {items.length > 0 && (
          <Link href="/app" className="btn btn-primary btn-md">
            <IconPlus className="size-4" /> New video
          </Link>
        )}
      </div>
      <ProjectsBrowser items={items} initialQuery={q} />
    </div>
  );
}
