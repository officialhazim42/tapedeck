// In-process job queue, status cache and file cleanup. Run a single app instance.
import { mkdir, readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { cacheDel, cacheGetMany, cacheSet } from "./cache";
import { expire, jobsByIds, updateJob } from "./db";
import { env } from "./env";
import { ApiError } from "./http";
import { UserError } from "./media";
import type { Job } from "./types";

type Task = { job: Job; sid: string; work: (dir: string, on: (p: number) => void) => Promise<string> };
const g = globalThis as unknown as {
  __queue?: { waiting: Task[]; running: number; reserved: number; cleanup?: Promise<void> };
};
const q = (g.__queue ??= { waiting: [], running: 0, reserved: 0 });

const MAX_BACKLOG = 20;
export const jobDir = (id: string) => path.join(env.dataDir, "files", id);
const statusKey = (sid: string, id: string) => `job:${sid}:${id}`;

/** Holds a queue slot while an upload streams in. Returns a release function. */
export function reserveSlot() {
  if (q.waiting.length + q.running + q.reserved >= MAX_BACKLOG) {
    throw new ApiError(503, "busy", "The deck is at capacity. Try again shortly.", 30);
  }
  q.reserved++;
  let released = false;
  return () => {
    if (!released) q.reserved--;
    released = true;
  };
}

export async function publish(sid: string, job: Job) {
  await cacheSet(statusKey(sid, job.id), job, job.status === "done" || job.status === "failed" ? 600 : 120);
}

/** Cache-first status read; all misses are fetched with one IN query. */
export async function statuses(sid: string, ids: string[]) {
  const cached = await cacheGetMany<Job>(ids.map((id) => statusKey(sid, id)));
  const missing = ids.filter((_, i) => !cached[i]);
  return [...cached.filter((j): j is Job => !!j), ...jobsByIds(sid, missing)];
}

export const forget = async (sid: string, ids: string[]) => {
  await cacheDel(ids.map((id) => statusKey(sid, id)));
  await Promise.all(ids.map((id) => rm(jobDir(id), { recursive: true, force: true })));
};

export function enqueue(task: Task) {
  startCleanup();
  q.waiting.push(task);
  pump();
}

function pump() {
  while (q.running < env.concurrency && q.waiting.length) {
    const task = q.waiting.shift()!;
    q.running++;
    execute(task)
      .catch((e) => console.error("[job]", e))
      .finally(() => {
        q.running--;
        pump();
      });
  }
}

async function execute({ job, sid, work }: Task) {
  const dir = jobDir(job.id);
  let lastWrite = 0;
  const save = async (patch: Partial<Job>, file?: string) => {
    Object.assign(job, patch);
    updateJob(job.id, { status: job.status, progress: job.progress, error: job.error, file });
    await publish(sid, job);
  };
  try {
    await mkdir(dir, { recursive: true });
    await save({ status: "processing" });
    const out = await work(dir, (p) => {
      if (Date.now() - lastWrite < 400) return;
      lastWrite = Date.now();
      if (job.status === "processing") void save({ progress: Math.round(p) });
    });
    // Keep only the result; uploaded source is deleted immediately.
    const others = (await readdir(dir)).filter((f) => f !== path.basename(out));
    await Promise.all(others.map((f) => rm(path.join(dir, f), { recursive: true, force: true })));
    await save({ status: "done", progress: 100, downloadable: true }, out);
  } catch (e) {
    console.warn("[job] failed:", e instanceof Error ? e.message.slice(0, 500) : e);
    await rm(dir, { recursive: true, force: true });
    await save({ status: "failed", error: e instanceof UserError ? e.message : "Conversion failed. Try another format." });
  }
}

export function startCleanup() {
  if (q.cleanup) return q.cleanup;
  const sweep = async () => {
    expire(Date.now() - env.fileTtlMs, Date.now() - 24 * 3_600_000);
    const root = path.join(env.dataDir, "files");
    for (const name of await readdir(root).catch(() => [] as string[])) {
      const s = await stat(path.join(root, name)).catch(() => null);
      if (s && Date.now() - s.mtimeMs > env.fileTtlMs) await rm(path.join(root, name), { recursive: true, force: true });
    }
  };
  const tick = () => sweep().catch((e) => console.warn("[cleanup]", e instanceof Error ? e.message : e));
  const initialSweep = tick();
  q.cleanup = initialSweep;
  setInterval(() => void tick(), 5 * 60_000).unref();
  return initialSweep;
}
