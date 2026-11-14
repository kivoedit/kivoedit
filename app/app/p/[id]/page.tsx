import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { projects } from "@/db/schema";
import { Editor } from "@/components/app/Editor";
import { getSession } from "@/lib/api";
import { requireSession } from "@/lib/page-auth";
import { projectDetail } from "@/lib/projects";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const session = await getSession();
  if (!session) return { title: "Editor" };
  const [p] = await db
    .select({ title: projects.title })
    .from(projects)
    .where(and(eq(projects.id, id), eq(projects.userId, session.user.id)));
  return { title: p?.title ?? "Editor" };
}

export default async function EditorPage({ params }: Props) {
  const { id } = await params;
  const session = await requireSession(`/app/p/${id}`);
  const detail = await projectDetail(id, session.user.id).catch(() => null);
  if (!detail) notFound();
  return <Editor initial={JSON.parse(JSON.stringify(detail))} />;
}
