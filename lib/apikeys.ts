import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { apiKeys, user } from "@/db/schema";
import { newId } from "./id";

const hash = (key: string) => createHash("sha256").update(key).digest("hex");

/** Create a personal API key. The full key is returned once and never stored. */
export async function createApiKey(userId: string, name: string) {
  const key = `kv_sk_${randomBytes(24).toString("base64url")}`;
  const id = newId("k");
  const prefix = key.slice(0, 14);
  await db.insert(apiKeys).values({ id, userId, name: name.slice(0, 60) || "MCP key", prefix, hash: hash(key) });
  return { id, key, prefix };
}

export async function listApiKeys(userId: string) {
  return db
    .select({ id: apiKeys.id, name: apiKeys.name, prefix: apiKeys.prefix, lastUsedAt: apiKeys.lastUsedAt, createdAt: apiKeys.createdAt })
    .from(apiKeys)
    .where(and(eq(apiKeys.userId, userId), isNull(apiKeys.revokedAt)))
    .orderBy(desc(apiKeys.createdAt));
}

export async function revokeApiKey(userId: string, id: string) {
  await db
    .update(apiKeys)
    .set({ revokedAt: new Date() })
    .where(and(eq(apiKeys.id, id), eq(apiKeys.userId, userId)));
}

/** Resolve a bearer key to its user (or null). Updates "last used" at most every 5 minutes. */
export async function userFromApiKey(key: string | null | undefined) {
  // kv_sk_ = KivoEdit keys; em_sk_ (EditMax) and volt_sk_ = keys made before the renames (still valid).
  if (!key || !(key.startsWith("kv_sk_") || key.startsWith("em_sk_") || key.startsWith("volt_sk_"))) return null;
  const [row] = await db
    .select({ keyId: apiKeys.id, lastUsedAt: apiKeys.lastUsedAt, id: user.id, name: user.name, email: user.email })
    .from(apiKeys)
    .innerJoin(user, eq(user.id, apiKeys.userId))
    .where(and(eq(apiKeys.hash, hash(key)), isNull(apiKeys.revokedAt)));
  if (!row) return null;
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 5 * 60_000) {
    await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, row.keyId));
  }
  return { id: row.id, name: row.name, email: row.email };
}
