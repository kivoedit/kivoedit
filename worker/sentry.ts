// Error tracking for the worker (lib/sentry.ts), only when SENTRY_DSN is set; otherwise the SDK isn't loaded at all.
// Imported right after ./env, before the database and the engine, so it is on before anything can fail.
if (process.env.SENTRY_DSN) {
  const [Sentry, { startSentry }] = await Promise.all([import("@sentry/node"), import("@/lib/sentry")]);
  startSentry(Sentry, "worker");
}

export {};
