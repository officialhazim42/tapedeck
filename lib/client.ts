"use client";

export class ClientError extends Error {
  constructor(message: string, public status = 0, public retryAfter?: number) {
    super(message);
  }
}

let token: Promise<string> | null = null;

export function session(fresh = false) {
  if (fresh || !token) {
    token = fetch("/api/session")
      .then(async (r) => {
        if (!r.ok) throw toError(r.status, await r.json().catch(() => null), r.headers.get("retry-after"));
        return (await r.json()).csrfToken as string;
      })
      .catch((e) => {
        token = null;
        throw e;
      });
  }
  return token;
}

function toError(status: number, body: unknown, retry: string | null) {
  const msg = (body as { error?: { message?: string } } | null)?.error?.message;
  return new ClientError(msg ?? "Request failed. Check your connection.", status, retry ? Number(retry) : undefined);
}

export async function api<T>(url: string, init: RequestInit = {}, retried = false): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("x-csrf-token", await session());
  if (typeof init.body === "string") headers.set("content-type", "application/json");
  const res = await fetch(url, { ...init, headers });
  if ((res.status === 401 || res.status === 403) && !retried) {
    await session(true);
    return api<T>(url, init, true);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw toError(res.status, body, res.headers.get("retry-after"));
  return body as T;
}

/** XHR, because fetch cannot report upload progress. */
export async function uploadFile<T>(url: string, file: File, onProgress: (p: number) => void): Promise<T> {
  const csrf = await session();
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("POST", url);
    x.setRequestHeader("x-csrf-token", csrf);
    x.setRequestHeader("content-type", "application/octet-stream");
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    x.onerror = () => reject(new ClientError("The upload was interrupted."));
    x.onload = () => {
      let body: unknown = null;
      try {
        body = JSON.parse(x.responseText);
      } catch {
        /* proxy error pages are not JSON */
      }
      if (x.status >= 200 && x.status < 300) resolve(body as T);
      else reject(toError(x.status, body, x.getResponseHeader("retry-after")));
    };
    x.send(file);
  });
}
