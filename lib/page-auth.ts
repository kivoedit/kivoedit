import { redirect } from "next/navigation";
import { getSession } from "./api";

/**
 * Session for server-rendered app pages. Layouts and pages render in parallel in the App Router,
 * so every page must guard itself (the layout's redirect alone doesn't stop the page from running).
 */
export async function requireSession(next = "/app") {
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(next)}`);
  return session;
}
