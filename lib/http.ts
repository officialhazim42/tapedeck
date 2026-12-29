// Shared request guards and responses: rate limit, cookies, CSRF, JSON errors.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { slidingWindow } from "./cache";
import { env } from "./env";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public retryAfter?: number,
  ) {
    super(message);
  }
}

// Compression happens outside the handlers: Next.js drops Content-Encoding set here.
// Self-hosted: Brotli in deploy/nginx.conf. Vercel: at the edge.
export function json(_req: Request, data: unknown, status = 200, headers = new Headers()) {
  headers.set("Cache-Control", "no-store");
  return Response.json(data, { status, headers });
}

/** Wraps a handler so every failure becomes a safe JSON error. */
export function route<A extends unknown[]>(fn: (req: Request, ...a: A) => Promise<Response>) {
  return async (req: Request, ...a: A) => {
    try {
      return await fn(req, ...a);
    } catch (e) {
      if (e instanceof ApiError) {
        const h = new Headers();
        if (e.retryAfter) h.set("Retry-After", String(e.retryAfter));
        return json(req, { error: { code: e.code, message: e.message, retryAfter: e.retryAfter } }, e.status, h);
      }
      console.error("[api]", e instanceof Error ? e.message : e);
      return json(req, { error: { code: "internal", message: "Something went wrong on the server." } }, 500);
    }
  };
}

const LIMITS = {
  metadata: 20,
  convert: 6,
  history: 60,
  status: 240,
  session: 30,
  download: 30,
  health: 60,
} as const;

export function clientIp(req: Request) {
  if (!env.trustProxy) return "shared";
  return req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "unknown";
}

export async function rateLimit(req: Request, bucket: keyof typeof LIMITS) {
  // IPs are hashed with the app secret, so raw addresses are never stored.
  const id = createHmac("sha256", env.secret).update(clientIp(req)).digest("hex").slice(0, 24);
  const r = await slidingWindow(`rl:${bucket}:${id}`, LIMITS[bucket], 60_000);
  if (!r.allowed) {
    const s = Math.max(1, Math.ceil(r.retryAfterMs / 1000));
    throw new ApiError(429, "rate_limited", `Too many requests. Try again in ${s}s.`, s);
  }
}

export function readCookie(req: Request, name: string) {
  const m = (req.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return m?.[1];
}

export function cookie(name: string, value: string, path: string, maxAge: number) {
  return `${name}=${value}; Path=${path}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

export const newSessionId = () => randomBytes(24).toString("hex");
export const csrfFor = (sid: string) => createHmac("sha256", env.secret).update(`csrf:${sid}`).digest("hex");

const same = (a: string, b: string) =>
  timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

export function requireSession(req: Request) {
  const sid = readCookie(req, "sid");
  if (!sid || !/^[a-f0-9]{48}$/.test(sid)) throw new ApiError(401, "no_session", "Session expired. Please retry.");
  return sid;
}

/** For state-changing requests: same origin + token header matching cookie and session. */
export function requireCsrf(req: Request) {
  const sid = requireSession(req);
  const origin = req.headers.get("origin");
  if (origin) {
    const expected = env.appOrigin ? new URL(env.appOrigin).host : req.headers.get("host");
    let host = "";
    try {
      host = new URL(origin).host;
    } catch {
      /* "null" origin stays empty */
    }
    if (host !== expected) throw new ApiError(403, "bad_origin", "Cross-origin request refused.");
  }
  const header = req.headers.get("x-csrf-token") ?? "";
  const stored = readCookie(req, "csrf") ?? "";
  if (!same(header, csrfFor(sid)) || !same(stored, csrfFor(sid))) {
    throw new ApiError(403, "bad_csrf", "Security token mismatch. Please retry.");
  }
  return sid;
}
