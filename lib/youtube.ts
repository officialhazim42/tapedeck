// URL validation and metadata. Processes are started with argument arrays, never a shell.
import { execFile } from "node:child_process";
import { tmpdir } from "node:os";
import { cacheGet, cacheSet } from "./cache";
import { env } from "./env";
import { ApiError } from "./http";
import { PRESETS } from "./presets";
import type { Metadata } from "./types";

const HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"]);

/** Accepts only YouTube video links and returns the 11-character ID. */
export function parseVideoId(input: string): string | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(u.protocol) || !HOSTS.has(u.hostname) || u.port || u.username) return null;
  const parts = u.pathname.split("/").filter(Boolean);
  const id =
    u.hostname === "youtu.be" ? parts[0]
    : parts[0] === "watch" ? u.searchParams.get("v")
    : ["shorts", "embed", "live"].includes(parts[0]) ? parts[1]
    : null;
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

export const canonicalUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

export function childEnv(home = tmpdir()): NodeJS.ProcessEnv {
  const keep = ["PATH", "LANG", "HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY", "SSL_CERT_FILE"];
  return {
    ...Object.fromEntries(keep.filter((k) => process.env[k]).map((k) => [k, process.env[k]])),
    HOME: home,
    NODE_ENV: process.env.NODE_ENV,
  };
}

function ytdlpInfo(id: string): Promise<{ title?: string; duration?: number; is_live?: boolean; formats?: { height?: number }[] }> {
  const args = ["--ignore-config", "--no-playlist", "--no-cache-dir", "--no-warnings", "--js-runtimes", env.jsRuntime,
    "--socket-timeout", "15", "-J", "--", canonicalUrl(id)];
  return new Promise((resolve, reject) => {
    execFile(env.ytdlp, args, { timeout: 30_000, maxBuffer: 20 * 1024 * 1024, env: childEnv() }, (err, stdout, stderr) => {
      if (err) {
        console.warn("[yt-dlp]", stderr.slice(-400));
        return reject(new ApiError(502, "lookup_failed", "YouTube did not return this video. It may be private, restricted or unavailable."));
      }
      try {
        resolve(JSON.parse(stdout));
      } catch {
        reject(new ApiError(502, "lookup_failed", "Unreadable response from YouTube."));
      }
    });
  });
}

const inflight = new Map<string, Promise<Metadata>>();

export async function getMetadata(id: string): Promise<Metadata & { cached: boolean }> {
  const key = `meta:${env.provider}:${id}`;
  const hit = await cacheGet<Metadata>(key);
  if (hit) return { ...hit, cached: true };

  // Concurrent misses for one video share a single lookup.
  let p = inflight.get(id);
  if (!p) {
    p = lookup(id).then(async (m) => {
      await cacheSet(key, m, 3600);
      return m;
    });
    inflight.set(id, p);
    p.finally(() => inflight.delete(id)).catch(() => {});
  }
  return { ...(await p), cached: false };
}

async function lookup(id: string): Promise<Metadata> {
  const base = { videoId: id, url: canonicalUrl(id) };
  if (env.provider === "stub") {
    return {
      ...base,
      title: `Demo tape ${id} (stub provider, not the real video)`,
      duration: 213,
      thumbnail: "/assets/demo-thumb.webp",
      formats: PRESETS,
      demo: true,
    };
  }
  const info = await ytdlpInfo(id);
  if (info.is_live) throw new ApiError(422, "live", "Live streams cannot be converted.");
  const maxHeight = Math.max(0, ...(info.formats ?? []).map((f) => f.height ?? 0));
  return {
    ...base,
    title: String(info.title ?? "Untitled").slice(0, 200),
    duration: Math.round(info.duration ?? 0),
    thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, // next/image re-encodes to WebP
    formats: PRESETS.filter((p) => p.kind === "audio" || p.height! <= maxHeight),
    demo: false,
  };
}
