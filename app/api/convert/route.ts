import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeWebStream } from "node:stream/web";
import { z } from "zod";
import { activeCount, insertJob, jobsByIds, updateJob } from "@/lib/db";
import { env } from "@/lib/env";
import { ApiError, json, rateLimit, requireCsrf, requireSession, route } from "@/lib/http";
import { enqueue, jobDir, publish, reserveSlot, statuses } from "@/lib/jobs";
import { convertStub, convertUpload, downloadYoutube } from "@/lib/media";
import { findPreset, type Preset } from "@/lib/presets";
import { getMetadata, parseVideoId } from "@/lib/youtube";

export const dynamic = "force-dynamic";
const MAX_ACTIVE_PER_SESSION = 2;

const YoutubeBody = z.object({
  url: z.string().trim().max(500),
  presetId: z.string().max(20),
});
const UploadQuery = z.object({
  name: z.string().min(1).max(200).regex(/\.(mp4|mkv|mov|webm)$/i, "Use an MP4, MKV, MOV or WebM file."),
  presetId: z.string().max(20),
});

function guardActive(sid: string) {
  if (activeCount(sid) >= MAX_ACTIVE_PER_SESSION) {
    throw new ApiError(429, "too_many_jobs", `Wait for one of your ${MAX_ACTIVE_PER_SESSION} active jobs to finish.`, 10);
  }
}

function create(sid: string, source: "youtube" | "upload", preset: Preset, title: string, thumbnail: string | null) {
  const id = randomUUID();
  insertJob({ id, sid, source, presetId: preset.id, title, thumbnail });
  return jobsByIds(sid, [id])[0];
}

export const POST = route(async (req) => {
  await rateLimit(req, "convert");
  const sid = requireCsrf(req);
  guardActive(sid);
  const isUpload = req.headers.get("content-type")?.startsWith("application/octet-stream");
  return isUpload ? upload(req, sid) : youtube(req, sid);
});

async function youtube(req: Request, sid: string) {
  const body = YoutubeBody.safeParse(await req.json().catch(() => null));
  const videoId = body.success ? parseVideoId(body.data.url) : null;
  const preset = body.success ? findPreset(body.data.presetId) : undefined;
  if (!videoId || !preset) throw new ApiError(400, "bad_request", "Check the link and the selected format.");

  const meta = await getMetadata(videoId);
  if (!meta.formats.some((f) => f.id === preset.id)) throw new ApiError(400, "bad_format", "Format not available for this video.");
  if (meta.duration > env.maxDuration) throw new ApiError(422, "too_long", "This video is longer than the allowed limit.");

  const release = reserveSlot();
  try {
    guardActive(sid); // re-check after awaiting
    const job = create(sid, "youtube", preset, meta.title, meta.thumbnail);
    await publish(sid, job);
    enqueue({
      job: { ...job },
      sid,
      work: (dir, on) =>
        env.provider === "stub" ? convertStub(dir, preset, on) : downloadYoutube(videoId, dir, preset, on),
    });
    return json(req, { job }, 202);
  } finally {
    release();
  }
}

async function upload(req: Request, sid: string) {
  const query = UploadQuery.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!query.success) throw new ApiError(400, "bad_request", query.error.issues[0].message);
  const preset = findPreset(query.data.presetId);
  if (!preset || preset.kind !== "audio") throw new ApiError(400, "bad_format", "Choose an audio format.");
  const tooBig = new ApiError(413, "too_large", `Files are limited to ${env.maxUploadMb} MB.`);
  if (Number(req.headers.get("content-length")) > env.maxUploadBytes) throw tooBig;
  if (!req.body) throw new ApiError(400, "bad_request", "The upload was empty.");

  const release = reserveSlot();
  // The user's file name is only a display title; it never becomes a path.
  const title = path.basename(query.data.name).replace(/[\u0000-\u001f]/g, "");
  const job = create(sid, "upload", preset, title, null);
  const dir = jobDir(job.id);
  const input = path.join(dir, "input.bin");
  try {
    await mkdir(dir, { recursive: true });
    let size = 0;
    const limit = new Transform({
      transform(chunk, _enc, done) {
        size += chunk.length;
        done(size > env.maxUploadBytes ? tooBig : null, chunk);
      },
    });
    await pipeline(Readable.fromWeb(req.body as unknown as NodeWebStream), limit, createWriteStream(input));
    await publish(sid, job);
    enqueue({ job: { ...job }, sid, work: (d, on) => convertUpload(input, d, preset, on) });
    return json(req, { job }, 202);
  } catch (e) {
    updateJob(job.id, { status: "failed", progress: 0, error: "Upload did not complete." });
    await rm(dir, { recursive: true, force: true });
    throw e;
  } finally {
    release();
  }
}

export const GET = route(async (req) => {
  await rateLimit(req, "status");
  const sid = requireSession(req);
  const ids = z.array(z.uuid()).min(1).max(10).safeParse(new URL(req.url).searchParams.get("ids")?.split(","));
  if (!ids.success) throw new ApiError(400, "bad_request", "Provide 1 to 10 job IDs.");
  return json(req, { jobs: await statuses(sid, ids.data) });
});
