import { randomBytes } from "node:crypto";
import path from "node:path";

const int = (v: string | undefined, d: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : d;
};

const g = globalThis as unknown as { __secret?: string };

export const env = {
  get secret(): string {
    const s = process.env.APP_SECRET;
    if (s && s.length >= 32) return s;
    if (process.env.NODE_ENV === "production") {
      throw new Error("APP_SECRET (32+ characters) is required in production");
    }
    return (g.__secret ??= randomBytes(32).toString("hex"));
  },
  appOrigin: process.env.APP_ORIGIN || "",
  redisUrl: process.env.REDIS_URL || "",
  trustProxy: process.env.TRUST_PROXY === "true",
  provider: process.env.YOUTUBE_PROVIDER === "yt-dlp" ? ("yt-dlp" as const) : ("stub" as const),
  ytdlp: process.env.YTDLP_PATH || "yt-dlp",
  jsRuntime: process.env.YTDLP_JS_RUNTIME || "node",
  ffmpeg: process.env.FFMPEG_PATH || "ffmpeg",
  ffprobe: process.env.FFPROBE_PATH || "ffprobe",
  dataDir: path.resolve(/* turbopackIgnore: true */ process.env.DATA_DIR || "./data"),
  maxUploadBytes: int(process.env.MAX_UPLOAD_MB, 500) * 1024 * 1024,
  maxUploadMb: int(process.env.MAX_UPLOAD_MB, 500),
  maxDuration: int(process.env.MAX_DURATION_SECONDS, 3600),
  concurrency: int(process.env.MAX_CONCURRENT_JOBS, 2),
  fileTtlMs: int(process.env.FILE_TTL_MINUTES, 60) * 60_000,
};
