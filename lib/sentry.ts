/**
 * Error tracking with Sentry, on only when SENTRY_DSN is set. The web server (instrumentation.ts, @sentry/nextjs) and
 * the worker (worker/sentry.ts, @sentry/node) each call startSentry() with their SDK; without a DSN the SDK isn't loaded.
 *
 * What goes to Sentry: everything reportError() and alert() report (lib/alert.ts), tagged `alert:<key>`, plus errors
 * nothing caught in the web server. Nothing else: no performance traces or sessions, and the SDK doesn't rewrite
 * libraries (postgres, the AWS SDK) as they load. Web stack frames are mapped back to our source files
 * through the build's source maps (mapBuildFrames).
 *
 * Privacy: the SDK collects no IP addresses, cookies, headers, query strings, request or response bodies, user details
 * or local variables (dataCollection), and before an event leaves, every string in it (messages, stack traces,
 * breadcrumbs) is scrubbed of email addresses, URL query strings, tokens and the values of failed database queries
 * (scrub() in lib/alert.ts). Of a request, only the method and path are kept.
 *
 * Volume: the same error is sent at most once every 5 minutes per process, so a failure loop can't use up the Sentry
 * quota. Set a rate limit on the DSN in Sentry as well (docs/OPERATIONS.md).
 */
import { readFileSync } from "node:fs";
import { SourceMap } from "node:module";
import path from "node:path";
import type { ErrorEvent, httpIntegration, NodeOptions, Scope, SeverityLevel } from "@sentry/node";
import { scrub, setErrorSink } from "./alert";

/** The part of the Sentry SDK used here: the same in @sentry/nextjs (server) and @sentry/node. */
export type SentrySdk = {
  init(options: NodeOptions): unknown;
  withScope<T>(callback: (scope: Scope) => T): T;
  captureException(exception: unknown): string;
  captureMessage(message: string, level?: SeverityLevel): string;
  flush(timeout?: number): Promise<boolean>;
  httpIntegration: typeof httpIntegration;
};

type Service = "web" | "worker";

const REPEAT_MS = 5 * 60_000;
const lastSent = new Map<string, number>();

/** False when the same error (alert key, type and message) went to Sentry from this process in the last 5 minutes. */
function firstInWindow(event: ErrorEvent): boolean {
  const values = event.exception?.values ?? [];
  const main = values[values.length - 1];
  const id = `${String(event.tags?.alert ?? "")}|${main?.type ?? ""}|${main?.value ?? event.message ?? ""}`;
  const now = Date.now();
  const last = lastSent.get(id);
  if (last !== undefined && now - last < REPEAT_MS) return false;
  lastSent.set(id, now);
  if (lastSent.size > 1000) for (const [k, t] of lastSent) if (now - t >= REPEAT_MS) lastSent.delete(k);
  return true;
}

/**
 * Fields dropped wherever they appear, e.g. a breadcrumb's `http.query` (a signed link's signature, which scrub()
 * can't tell from a URL without its host). dataCollection should have left them out already.
 */
const DROP_FIELD = /^(http\.query|http\.fragment|query_string|cookies?|set-cookie|authorization|headers)$/i;

/** Every string in the event, scrubbed in place (messages, stack frames, breadcrumbs, contexts). */
function scrubStrings(value: unknown, depth = 0): unknown {
  if (typeof value === "string") return scrub(value);
  if (!value || typeof value !== "object" || depth > 24) return value;
  const obj = value as Record<string, unknown>;
  for (const k of Object.keys(obj)) {
    if (DROP_FIELD.test(k)) delete obj[k];
    else obj[k] = scrubStrings(obj[k], depth + 1);
  }
  return value;
}

/** What may leave the server: of a request only its method and path, no user, and every string scrubbed. */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  if (event.request) event.request = { method: event.request.method, url: event.request.url?.split(/[?#]/)[0] };
  delete event.user;
  return scrubStrings(event) as ErrorEvent;
}

/*
 * Web stack frames, mapped back to our source. The web server runs the minified build in .next/server, and Next.js
 * formats error stacks itself without source maps (even under --enable-source-maps), so a web frame would read
 * `_0zlq5e6jk67x5._.js in s at line 1:175`. Before an event is sent, each such frame is mapped through the build's
 * server source maps (next.config.ts) to our file, line and code. Only events that are sent pay for this; a frame
 * without a map stays as it is. Worker frames already name the TypeScript sources (tsx maps them).
 */
const BUILD_DIR = `${path.sep}.next${path.sep}server${path.sep}`;
const CONTEXT_LINES = 5;
type BuildMap = { map: SourceMap; dir: string; sources: string[]; content: (string | null)[] };
type Origin = { originalSource: string; originalLine: number; originalColumn: number; name?: string };
const buildMaps = new Map<string, BuildMap | null>();

function buildMap(chunk: string): BuildMap | null {
  if (!buildMaps.has(chunk)) {
    if (buildMaps.size >= 16) buildMaps.clear();
    let loaded: BuildMap | null = null;
    try {
      const payload = JSON.parse(readFileSync(`${chunk}.map`, "utf8"));
      loaded = { map: new SourceMap(payload), dir: path.resolve(path.dirname(chunk), payload.sourceRoot ?? ""), sources: payload.sources ?? [], content: payload.sourcesContent ?? [] };
    } catch {
      // No readable map for this chunk: its frames stay as they are.
    }
    buildMaps.set(chunk, loaded);
  }
  return buildMaps.get(chunk) ?? null;
}

const clip = (line: string, column = 0) => (line.length <= 200 ? line : line.slice(Math.max(0, column - 100), column + 100));

export function mapBuildFrames(event: ErrorEvent): ErrorEvent {
  for (const exception of event.exception?.values ?? []) {
    const frames = exception.stacktrace?.frames ?? [];
    const hits = frames.map((frame) => {
      if (!frame.filename?.includes(BUILD_DIR) || !frame.lineno || !frame.colno) return undefined;
      const built = buildMap(frame.filename);
      const entry = built?.map.findEntry(frame.lineno - 1, frame.colno - 1) as Partial<Origin> | undefined;
      return built && typeof entry?.originalSource === "string" ? { built, entry: entry as Origin } : undefined;
    });
    frames.forEach((frame, i) => {
      const hit = hits[i];
      if (!hit) return;
      const { built, entry } = hit;
      let source = entry.originalSource;
      try {
        source = decodeURIComponent(source);
      } catch {
        // Not URL-encoded after all: use it as it is.
      }
      const file = path.relative(process.cwd(), path.resolve(built.dir, source)).split(path.sep).join("/");
      const code = built.content[built.sources.indexOf(entry.originalSource)]?.split("\n");
      const line = entry.originalLine;
      frame.filename = file;
      delete frame.module;
      // Named the way Node names a mapped frame: by the name its caller used at the call site, when the map has it. Else
      // only a method name is kept: the build renames local functions (`s`, `E`), so a bare name is noise, and as it can
      // change from build to build it would split one Sentry issue into new ones across deploys (with no name, Sentry
      // groups by the line of code instead).
      const method = /\.([A-Za-z_$][\w$]*)$/.exec(frame.function ?? "")?.[1];
      frame.function = hits[i - 1]?.entry.name || method || undefined;
      frame.lineno = line + 1;
      frame.colno = entry.originalColumn + 1;
      frame.in_app = !file.includes("node_modules/");
      frame.pre_context = code?.slice(Math.max(0, line - CONTEXT_LINES), line).map((l) => clip(l));
      frame.context_line = code?.[line] === undefined ? undefined : clip(code[line], entry.originalColumn);
      frame.post_context = code?.slice(line + 1, line + 1 + CONTEXT_LINES).map((l) => clip(l));
    });
  }
  return event;
}

export function sentryOptions(service: Service, sdk: Pick<SentrySdk, "httpIntegration">): NodeOptions {
  // Our own handlers in worker/index.ts report crashes (and exit after flushing); Sentry's would report them twice.
  const drop = new Set(["Http", "LocalVariables", "LocalVariablesAsync", "ProcessSession", ...(service === "worker" ? ["OnUncaughtException", "OnUnhandledRejection"] : [])]);
  return {
    dsn: process.env.SENTRY_DSN,
    environment: process.env.SENTRY_ENVIRONMENT || (process.env.NODE_ENV === "production" ? "production" : "development"),
    release: process.env.SENTRY_RELEASE || undefined,
    initialScope: { tags: { service } },
    integrations: (defaults) => [
      ...defaults.filter((i) => !drop.has(i.name)),
      // Breadcrumbs of outgoing requests only: no sessions per incoming request, no spans, no trace headers.
      sdk.httpIntegration({ sessions: false, spans: false, tracePropagation: false, disableIncomingRequestSpans: true }),
    ],
    // No sentry-trace / baggage headers on requests to storage, Anthropic, Groq, Whop or Resend.
    tracePropagationTargets: [],
    // Errors only: no load-time rewriting of libraries (it exists for tracing), and error messages stay as thrown.
    enableRuntimeChannelInjection: false,
    enhanceFetchErrorMessages: "report-only",
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
    },
    maxBreadcrumbs: 50,
    // No tracesSampleRate: tracing is off, so no spans or transactions are recorded or sent.
    beforeSend: (event) => (firstInWindow(event) ? scrubEvent(mapBuildFrames(event)) : null),
  };
}

/** Starts Sentry with `sdk` and makes reportError() and alert() send to it. Does nothing (returns false) without SENTRY_DSN. */
export function startSentry(sdk: SentrySdk, service: Service): boolean {
  if (!process.env.SENTRY_DSN) return false;
  const options = sentryOptions(service, sdk);
  sdk.init(options);
  setErrorSink({
    error(key, error, context) {
      sdk.withScope((scope) => {
        scope.setTag("alert", key);
        if (context) scope.setContext("kivoedit", { context });
        sdk.captureException(error instanceof Error ? error : new Error(String(error)));
      });
    },
    message(key, text) {
      sdk.withScope((scope) => {
        scope.setTag("alert", key);
        // One issue per alert key, whatever numbers the text carries.
        scope.setFingerprint(["alert", key]);
        sdk.captureMessage(text, "warning");
      });
    },
    flush: (ms) => sdk.flush(ms),
  });
  console.log(`[sentry] error tracking on (${service}, ${options.environment}${options.release ? `, release ${options.release}` : ""})`);
  return true;
}
