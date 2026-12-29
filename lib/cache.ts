// Redis cache + sliding-window store with an in-memory fallback.
import Redis from "ioredis";
import { randomUUID } from "node:crypto";
import { env } from "./env";

type Entry = { v: string; exp: number };
type State = { redis: Redis | null; mem: Map<string, Entry>; hits: Map<string, number[]> };

const g = globalThis as unknown as { __cache?: State };

function state(): State {
  if (g.__cache) return g.__cache;
  let redis: Redis | null = null;
  if (env.redisUrl) {
    redis = new Redis(env.redisUrl, { maxRetriesPerRequest: 1, commandTimeout: 800 });
    redis.on("error", (e) => console.warn("[redis]", e.message));
  }
  const s: State = { redis, mem: new Map(), hits: new Map() };
  setInterval(() => {
    const now = Date.now();
    for (const [k, e] of s.mem) if (e.exp < now) s.mem.delete(k);
    for (const [k, h] of s.hits) if (!h.length || h[h.length - 1] < now - 3_600_000) s.hits.delete(k);
  }, 60_000).unref();
  return (g.__cache = s);
}

const MEM_LIMIT = 5000;

function memSet(key: string, v: string, ttl: number) {
  const { mem } = state();
  if (mem.size >= MEM_LIMIT) mem.delete(mem.keys().next().value!);
  mem.set(key, { v, exp: Date.now() + ttl * 1000 });
}

/** Batched read: one MGET round trip, never one call per key. */
export async function cacheGetMany<T>(keys: string[]): Promise<(T | null)[]> {
  if (!keys.length) return [];
  const { redis, mem } = state();
  if (redis) {
    try {
      return (await redis.mget(...keys)).map((v) => (v ? (JSON.parse(v) as T) : null));
    } catch {
      /* fall through to memory */
    }
  }
  return keys.map((k) => {
    const e = mem.get(k);
    return e && e.exp > Date.now() ? (JSON.parse(e.v) as T) : null;
  });
}

export async function cacheGet<T>(key: string) {
  return (await cacheGetMany<T>([key]))[0];
}

export async function cacheSet(key: string, value: unknown, ttlSeconds: number) {
  const v = JSON.stringify(value);
  const { redis } = state();
  if (redis) {
    try {
      await redis.set(key, v, "EX", ttlSeconds);
      return;
    } catch {
      /* fall through */
    }
  }
  memSet(key, v, ttlSeconds);
}

export async function cacheDel(keys: string[]) {
  if (!keys.length) return;
  const { redis, mem } = state();
  keys.forEach((k) => mem.delete(k));
  if (redis) await redis.del(...keys).catch(() => {});
}

// Atomic sliding-window log. Returns {allowed, retryAfterMs}.
const LUA = `
local key, now, window, limit = KEYS[1], tonumber(ARGV[1]), tonumber(ARGV[2]), tonumber(ARGV[3])
redis.call('ZREMRANGEBYSCORE', key, 0, now - window)
if redis.call('ZCARD', key) >= limit then
  local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
  return {0, tonumber(oldest[2]) + window - now}
end
redis.call('ZADD', key, now, ARGV[4])
redis.call('PEXPIRE', key, window)
return {1, 0}`;

export async function slidingWindow(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const { redis, hits } = state();
  if (redis) {
    try {
      const [ok, retry] = (await redis.eval(LUA, 1, key, now, windowMs, limit, `${now}-${randomUUID()}`)) as number[];
      return { allowed: ok === 1, retryAfterMs: retry };
    } catch {
      /* fall through */
    }
  }
  const log = (hits.get(key) ?? []).filter((t) => t > now - windowMs);
  hits.set(key, log);
  if (log.length >= limit) return { allowed: false, retryAfterMs: log[0] + windowMs - now };
  log.push(now);
  return { allowed: true, retryAfterMs: 0 };
}

export async function cacheBackend(): Promise<"redis" | "memory" | "memory (redis unreachable)"> {
  const { redis } = state();
  if (!redis) return "memory";
  try {
    await redis.ping();
    return "redis";
  } catch {
    return "memory (redis unreachable)";
  }
}
