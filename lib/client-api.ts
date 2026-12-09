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

/** PUT a file to a signed URL with upload progress (fetch can't report upload progress). */
export function uploadFile(url: string, file: File, contentType: string, onProgress: (fraction: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload of ${file.name} failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error(`Upload of ${file.name} failed — check your connection`));
    xhr.send(file);
  });
}

export interface Me {
  user: { id: string; name: string; email: string; image?: string | null };
  plan: import("./plans").Plan;
  /** Founder access (FOUNDER_EMAILS, while checkout is off): `plan` is Pro, with no subscription. */
  founder: boolean;
  usage: { used: number; limit: number; remaining: number; period: "lifetime" | "month"; since: string | null; renewsAt: string | null };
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
  billing: { enabled: boolean; provider: "whop"; inr: boolean; yearly: boolean; testMode: boolean; trial: { available: boolean; price: number; days: number } };
  devPlanSwitch: boolean;
}
