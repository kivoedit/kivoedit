import type { Metadata } from "next";
import { ToolPage } from "@/components/creator-tools/ToolPage";

/** /title-generator — standalone Creator Tool (Creator+Pro/admin). Dynamic: must NOT move under app/(marketing). */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Title Generator", description: "Ten click-scored title options plus thumbnail text for your video. Included with Creator and Pro." };

export default function Page() {
  return (
    <ToolPage
      tool="title-generator"
      included={[
    "10 titles, each scored with the reason why",
    "Curiosity, number, mistake and transformation angles",
    "5 thumbnail-text options that pair with the titles",
    "No clickbait your video cannot pay off",
      ]}
    />
  );
}
