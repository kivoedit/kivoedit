import type { Metadata } from "next";
import { StudioTool } from "@/components/app/StudioTool";

/** /app/caption-ai — tool inside the main KivoEdit Studio shell. */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "caption-ai" };

export default function Page() {
  return <StudioTool tool="caption-ai" />;
}
