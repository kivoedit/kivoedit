import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { reportError } from "./alert";
import { auth } from "./auth";

import { HttpError } from "./http-error";

// Kept free of server imports so pure modules (lib/timeline-ops.ts) and scripts can throw it too.
export { HttpError };

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

export async function requireUser() {
  const s = await getSession();
  if (!s) throw new HttpError(401, "Please sign in.", "unauthorized");
  return s.user;
}

export async function parseBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new HttpError(400, "Invalid JSON body.");
  }
  return schema.parse(raw);
}

/** Wrap a route handler: typed errors become JSON responses with the right status. */
export function route<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message, code: e.code }, e.status);
      if (e instanceof ZodError) return json({ error: e.issues[0]?.message ?? "Invalid request", issues: e.issues }, 400);
      // Unexpected: logged with its stack and alerted (lib/alert.ts), never shown to the user.
      const req = args[0] instanceof Request ? args[0] : null;
      reportError("api-error", e, req ? `${req.method} ${new URL(req.url).pathname}` : "API route");
      return json({ error: "Something went wrong. Please try again." }, 500);
    }
  };
}
