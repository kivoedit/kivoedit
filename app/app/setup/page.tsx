import { notFound } from "next/navigation";
import { SetupChecklist } from "@/components/app/SetupChecklist";

export const metadata = { title: "Setup" };

/** Development-only checklist: which keys are connected, tested live. */
export default function SetupPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <SetupChecklist />;
}
