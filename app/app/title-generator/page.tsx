import type { Metadata } from "next";
import { StudioTool } from "@/components/app/StudioTool";

/** /app/title-generator — tool inside the main KivoEdit Studio shell. */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "title-generator" };

export default function Page() {
  return <StudioTool tool="title-generator" />;
}
