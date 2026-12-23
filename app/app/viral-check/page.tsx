import type { Metadata } from "next";
import { StudioTool } from "@/components/app/StudioTool";

/** /app/viral-check — tool inside the main KivoEdit Studio shell. */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "viral-check" };

export default function Page() {
  return <StudioTool tool="viral-check" />;
}
