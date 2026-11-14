import { redirect } from "next/navigation";

/** Old URL: the composer now lives on the app home. Keep links working. */
export default async function NewVideoRedirect({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = new URLSearchParams(await searchParams);
  if (sp.has("vibe")) {
    sp.set("style", sp.get("vibe")!);
    sp.delete("vibe");
  }
  redirect(`/app${sp.size ? `?${sp}` : ""}`);
}
