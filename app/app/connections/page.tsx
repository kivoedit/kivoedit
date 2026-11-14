import type { Metadata } from "next";
import { Connections } from "@/components/app/Connections";

export const metadata: Metadata = { title: "Connections" };

export default function ConnectionsPage() {
  const endpoint = `${(process.env.APP_URL || "http://localhost:3100").replace(/\/$/, "")}/api/mcp`;
  return <Connections endpoint={endpoint} />;
}
