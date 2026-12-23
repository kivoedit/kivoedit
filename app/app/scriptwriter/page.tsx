import type { Metadata } from "next";
import { StudioTool } from "@/components/app/StudioTool";

/** /app/scriptwriter — tool inside the main KivoEdit Studio shell. */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "scriptwriter" };

export default function Page() {
  return <StudioTool tool="scriptwriter" />;
}
