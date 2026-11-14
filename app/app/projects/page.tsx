import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { ProjectGrid } from "@/components/app/Projects";
import { requireSession } from "@/lib/page-auth";
import { storage } from "@/lib/storage";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage() {
  const session = await requireSession("/app/projects");
  const rows = await db.select().from(projects).where(eq(projects.userId, session.user.id)).orderBy(desc(projects.updatedAt)).limit(300);
  const items = await Promise.all(
    rows.map(async (p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      updatedAt: p.updatedAt.toISOString(),
      thumbUrl: p.thumbKey ? await storage.presignGet(p.thumbKey, { expiresSec: 6 * 3600 }) : null,
    })),
  );
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8">
      <h1 className="text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">Projects</h1>
      <p className="mt-2 text-fog">{items.length ? `${items.length} video${items.length > 1 ? "s" : ""}` : "Nothing here yet."}</p>
      <div className="mt-8">
        <ProjectGrid
          items={items}
          empty={
            <Link href="/app" className="inline-flex rounded-full bg-volt px-5 py-2.5 text-sm font-semibold text-ink">
              Make your first video
            </Link>
          }
        />
      </div>
    </div>
  );
}
