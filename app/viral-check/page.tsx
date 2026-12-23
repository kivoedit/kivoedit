import type { Metadata } from "next";
import { ToolPage } from "@/components/creator-tools/ToolPage";

/** /viral-check — standalone Creator Tool (Creator+Pro/admin). Dynamic: must NOT move under app/(marketing). */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Viral Check", description: "Scores for hook, title, retention and CTA, weak points, hook rewrites and an action plan. Included with Creator and Pro." };

export default function Page() {
  return (
    <ToolPage
      tool="viral-check"
      included={[
    "Hook, title, retention and CTA scores",
    "Specific weak points, not generic advice",
    "5 stronger hook rewrites",
    "A concrete action plan before you post",
      ]}
    />
  );
}
