import type { Metadata } from "next";
import Link from "next/link";
import { ProjectsBrowser } from "@/components/app/Projects";
import { IconPlus } from "@/components/icons";
import { PageHeader } from "@/components/ui";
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
      <PageHeader
        title="Your projects"
        sub={items.length ? `${items.length} video${items.length > 1 ? "s" : ""}. Open one to watch it, change it by chatting or download it.` : "Your finished videos will live here."}
        actions={
          items.length > 0 && (
            <Link href="/app" className="btn-glow inline-flex h-11 items-center gap-2 rounded-[14px] bg-volt px-5 text-[15px] font-semibold text-white">
              <IconPlus className="size-4" /> New video
            </Link>
          )
        }
      />
      <ProjectsBrowser items={items} initialQuery={q} />
    </div>
  );
}
