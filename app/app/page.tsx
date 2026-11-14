import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { Home } from "@/components/app/Home";
import { VIBES, type Vibe } from "@/engine/types";
import { requireSession } from "@/lib/page-auth";
import { storage } from "@/lib/storage";
import { quota } from "@/lib/usage";

export const metadata: Metadata = { title: "Home" };

export default async function AppHome({ searchParams }: { searchParams: Promise<{ prompt?: string; style?: string; link?: string }> }) {
  const sp = await searchParams;
  const session = await requireSession("/app");
  const [q, rows] = await Promise.all([
    quota(session.user.id),
    db.select().from(projects).where(eq(projects.userId, session.user.id)).orderBy(desc(projects.updatedAt)).limit(10),
  ]);
  const recent = await Promise.all(
    rows.map(async (p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      updatedAt: p.updatedAt.toISOString(),
      thumbUrl: p.thumbKey ? await storage.presignGet(p.thumbKey, { expiresSec: 6 * 3600 }) : null,
    })),
  );
  const style = (VIBES as readonly string[]).includes(sp.style ?? "") ? (sp.style as Vibe) : "auto";
  return (
    <Home
      name={session.user.name || ""}
      plan={{ name: q.plan.name, maxVariations: q.plan.maxVariations, maxFootageMinutes: q.plan.maxFootageMinutes, maxClips: q.plan.maxClips, remaining: q.remaining }}
      initial={{ prompt: sp.prompt?.slice(0, 1000), style, link: sp.link?.slice(0, 2000) }}
      recent={recent}
    />
  );
}
