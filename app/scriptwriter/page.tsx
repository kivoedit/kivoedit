import type { Metadata } from "next";
import { ToolPage } from "@/components/creator-tools/ToolPage";

/** /scriptwriter — standalone Creator Tool (Creator+Pro/admin). Dynamic: must NOT move under app/(marketing). */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "AI Scriptwriter", description: "Type an idea, get a complete Shorts or long-form script with hook, pattern interrupts and CTA. Included with Creator and Pro." };

export default function Page() {
  return (
    <ToolPage
      tool="scriptwriter"
      included={[
    "Complete hook-to-CTA script, line by line",
    "Short/Reel and long-video formats",
    "Tone matched to your topic automatically",
    "Copy any line straight into your shoot or edit",
      ]}
    />
  );
}
