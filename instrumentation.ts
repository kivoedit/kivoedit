import type { Instrumentation } from "next";

/** Runs once when the Next.js server starts. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { checkEnv } = await import("./lib/env-check");
    checkEnv("web");
    // Error tracking (lib/sentry.ts), only when SENTRY_DSN is set; otherwise the SDK isn't loaded at all.
    if (process.env.SENTRY_DSN) {
      const [Sentry, { startSentry }] = await Promise.all([import("@sentry/nextjs"), import("./lib/sentry")]);
      startSentry(Sentry, "web");
    }
  }
}

/**
 * Every error Next.js itself catches while rendering a page or running a route (errors inside lib/api's route()
 * wrapper are reported there): logged with its stack and sent to ALERT_WEBHOOK_URL and Sentry (lib/alert.ts), scrubbed
 * of email addresses and URL query strings. Only the path is reported, never the query or the body.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportError } = await import("./lib/alert");
  const path = request.path.split("?")[0];
  reportError("web-error", error, `${request.method} ${path} (${context.routeType} ${context.routePath})`);
};
