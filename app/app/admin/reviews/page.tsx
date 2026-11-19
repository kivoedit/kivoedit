import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminReviews } from "@/components/app/AdminReviews";
import { requireSession } from "@/lib/page-auth";
import { isAdmin, listAllReviews } from "@/lib/reviews";

export const metadata: Metadata = { title: "Reviews" };

/** Moderation for the review wall. Only people listed in ADMIN_EMAILS can open it. */
export default async function AdminReviewsPage() {
  const session = await requireSession("/app/admin/reviews");
  if (!isAdmin(session.user.email)) notFound();
  const rows = await listAllReviews();
  const appUrl = (process.env.APP_URL || "http://localhost:3100").replace(/\/$/, "");
  return (
    <AdminReviews
      shareUrl={`${appUrl}/review`}
      initial={rows.map((r) => ({
        id: r.id,
        rating: r.rating,
        body: r.body,
        displayName: r.displayName,
        role: r.role,
        consent: r.consent,
        status: r.status,
        source: r.source,
        sourceUrl: r.sourceUrl,
        avatarUrl: r.avatarUrl,
        createdAt: r.createdAt.toISOString(),
      }))}
    />
  );
}
