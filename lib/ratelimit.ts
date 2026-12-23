import { HttpError } from "./api";

/**
 * Small in-memory sliding-window rate limiter for mutation routes (one web process per server, see compose.prod.yml).
 * Protects the AI/render budget and storage from scripted abuse. Limits are per user (or per IP before sign-in).
 * If KivoEdit ever runs several web replicas, move this to Postgres or Redis.
 */
const RULES = {
  /** creating projects / registering uploads and links */
  write: { max: 60, windowSec: 60 },
  /** starting edits: each one costs AI + render time */
  edit: { max: 12, windowSec: 60 },
  /** checkout, cancel, API keys */
  account: { max: 10, windowSec: 60 },
  /** MCP calls from AI clients */
  mcp: { max: 120, windowSec: 60 },
  /** MCP app sign-in: registering an app and trading its code for a token (per IP, before any account is known) */
  oauth: { max: 30, windowSec: 60 },
  /** the composer's time estimate (asked as clips and settings change, half a second after the last change) */
  estimate: { max: 90, windowSec: 60 },
  /** voice-to-text for the prompt box (each one is a short Whisper call) */
  voice: { max: 20, windowSec: 60 },
  /** Caption AI generations: each one is an AI call */
  caption: { max: 20, windowSec: 60 },
  /** Creator Tools generations (Scriptwriter / Title Generator / Viral Check): each one is an AI call */
  "creator-tools": { max: 20, windowSec: 60 },
} as const;
export type RateRule = keyof typeof RULES;

declare global {
  var __voltRate: Map<string, number[]> | undefined;
}
const hits = (globalThis.__voltRate ??= new Map<string, number[]>());
let lastSweep = Date.now();

export function rateLimit(rule: RateRule, who: string) {
  const { max, windowSec } = RULES[rule];
  const now = Date.now();
  const since = now - windowSec * 1000;
  const key = `${rule}:${who}`;
  const list = (hits.get(key) ?? []).filter((t) => t > since);
  if (list.length >= max) {
    const retry = Math.max(1, Math.ceil((list[0]! + windowSec * 1000 - now) / 1000));
    hits.set(key, list);
    throw new HttpError(429, `Too many requests — try again in ${retry}s.`, "rate_limited");
  }
  list.push(now);
  hits.set(key, list);
  if (now - lastSweep > 5 * 60_000) {
    lastSweep = now;
    for (const [k, v] of hits) if (!v.length || v[v.length - 1]! < now - 3600_000) hits.delete(k);
  }
}

/** Best-effort client IP behind Caddy (X-Forwarded-For is set by the proxy). */
export function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}
