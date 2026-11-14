import type { Viewport } from "next";
import { redirect } from "next/navigation";
import { Shell } from "@/components/app/Shell";
import { getSession } from "@/lib/api";
import { quota } from "@/lib/usage";

export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#0a0b09" };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login?next=/app");
  const q = await quota(session.user.id);
  return (
    <Shell user={{ name: session.user.name, email: session.user.email, plan: q.plan.name, remaining: q.remaining, limit: q.limit, period: q.plan.period }}>
      {children}
    </Shell>
  );
}
