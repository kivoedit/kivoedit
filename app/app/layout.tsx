import type { Viewport } from "next";
import { redirect } from "next/navigation";
import { Shell } from "@/components/app/Shell";
import { getSession } from "@/lib/api";
import { devSetupGaps } from "@/lib/env-check";
import { quota } from "@/lib/usage";

export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#ffffff" };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login?next=/app");
  const q = await quota(session.user.id);
  return (
    <Shell
      user={{
        name: session.user.name,
        email: session.user.email,
        plan: q.trial ? `${q.plan.name} trial` : q.plan.name,
        remaining: q.remaining,
        limit: q.limit,
        period: q.trial ? "trial" : q.plan.id === "free" ? "none" : "month",
        access: q.founder ? "founder" : q.beta ? "beta" : undefined,
      }}
      setup={devSetupGaps()}
    >
      {children}
    </Shell>
  );
}
