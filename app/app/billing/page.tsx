import type { Metadata } from "next";
import { Billing } from "@/components/app/Billing";

export const metadata: Metadata = { title: "Plan & billing" };

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ checkout?: string; plan?: string; interval?: string; currency?: string }> }) {
  return <Billing initial={await searchParams} />;
}
