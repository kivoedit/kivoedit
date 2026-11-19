import type { Metadata } from "next";
import { NotFoundView } from "@/components/marketing/NotFoundView";

export const metadata: Metadata = { title: "Page not found" };

/** Ref 06's 404 in design.md primary (see NotFoundView). */
export default function NotFound() {
  return <NotFoundView />;
}
