import { execFile } from "node:child_process";
import { cacheBackend } from "@/lib/cache";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { json, rateLimit, route } from "@/lib/http";

export const dynamic = "force-dynamic";

const has = (cmd: string, flag: string) =>
  new Promise<boolean>((resolve) => execFile(cmd, [flag], { timeout: 5000 }, (e) => resolve(!e)));

export const GET = route(async (req) => {
  await rateLimit(req, "health");
  db().prepare("SELECT 1").get();
  const [cache, ffmpeg, ytdlp] = await Promise.all([
    cacheBackend(),
    has(env.ffmpeg, "-version"),
    env.provider === "yt-dlp" ? has(env.ytdlp, "--version") : Promise.resolve(true),
  ]);
  const ok = ffmpeg && ytdlp;
  return json(req, { status: ok ? "ok" : "degraded", cache, provider: env.provider, ffmpeg, ytdlp }, ok ? 200 : 503);
});
