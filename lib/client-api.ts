"use client";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(path, {
    method: init.method ?? (init.body ? "POST" : "GET"),
    headers: init.body ? { "Content-Type": "application/json" } : undefined,
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
  if (!res.ok) throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status, data.code);
  return data as T;
}

/** A failed upload, and whether trying again could help (a dropped connection or a busy server; not a refused file). */
export class UploadError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
  }
}

function putOnce(url: string, file: File, contentType: string, onProgress: (loaded: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      const retryable = xhr.status === 408 || xhr.status === 429 || xhr.status >= 500;
      reject(new UploadError(`Upload of ${file.name} failed (${xhr.status})`, retryable));
    };
    xhr.onerror = () => reject(new UploadError(`Upload of ${file.name} failed. Check your connection`, true));
    xhr.send(file);
  });
}

/** Wait `ms`, and while the browser is offline, until it's back (2 minutes at most). */
function pause(ms: number): Promise<void> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || navigator.onLine) return void setTimeout(resolve, ms);
    const done = () => {
      window.removeEventListener("online", done);
      clearTimeout(t);
      setTimeout(resolve, 500);
    };
    const t = setTimeout(done, 120_000);
    window.addEventListener("online", done);
  });
}

/**
 * PUT a file to a signed URL with upload progress (fetch can't report upload progress). A dropped connection or a busy
 * server is tried again, up to `retries` more times (after 1, 3 and 9 s, or once the browser is back online), from
 * the start: a signed link takes one whole body. `onProgress` hears the bytes sent so far (0 again on a retry),
 * `onRetry` each new try.
 */
export async function uploadFile(
  url: string,
  file: File,
  contentType: string,
  onProgress: (loaded: number) => void,
  opts: { retries?: number; onRetry?: (attempt: number) => void } = {},
): Promise<void> {
  const retries = opts.retries ?? 3;
  for (let attempt = 0; ; attempt++) {
    try {
      await putOnce(url, file, contentType, onProgress);
      onProgress(file.size);
      return;
    } catch (e) {
      if (!(e instanceof UploadError) || !e.retryable || attempt >= retries) throw e;
      onProgress(0);
      opts.onRetry?.(attempt + 1);
      await pause(1000 * 3 ** attempt);
    }
  }
}

export interface Me {
  user: { id: string; name: string; email: string; image?: string | null };
  plan: import("./plans").Plan;
  /** Founder access (FOUNDER_EMAILS, while checkout is off): `plan` is Pro, with no subscription. */
  founder: boolean;
  /** Invited to the private test while checkout is off: the trial plan's limits (lib/access.ts). */
  beta: boolean;
  usage: {
    used: number;
    limit: number;
    remaining: number;
    period: "lifetime" | "month";
    trial: boolean;
    since: string | null;
    renewsAt: string | null;
    /** Videos the AI director made in the same window, against the plan's directedEdits (lib/usage.ts quota). */
    directed: { used: number; limit: number; remaining: number };
    /** AI chat changes made in the same window, against the plan's chatChanges (lib/usage.ts quota). */
    chat: { used: number; limit: number; remaining: number };
  };
  subscription: {
    /** After a plan switch: the plan that takes over when this one ends. */
    next: { plan: string; interval: string } | null;
    plan: string;
    interval: string;
    status: string;
    currency: string | null;
    cancelAtPeriodEnd: boolean;
    currentPeriodEnd: string | null;
  } | null;
  billing: { enabled: boolean; provider: "whop"; inr: boolean; yearly: boolean; testMode: boolean; trial: { available: boolean; price: number; days: number; videos: number } };
  devPlanSwitch: boolean;
}
