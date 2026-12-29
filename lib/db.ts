// SQLite (built into Node). Every list query is a single JOIN: no per-row lookups.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { env } from "./env";
import { PRESETS } from "./presets";
import type { Job, JobStatus } from "./types";

const g = globalThis as unknown as { __db?: DatabaseSync };

export function db() {
  if (g.__db) return g.__db;
  mkdirSync(env.dataDir, { recursive: true });
  const d = new DatabaseSync(path.join(env.dataDir, "deck.sqlite"));
  d.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS presets (
      id TEXT PRIMARY KEY, label TEXT NOT NULL, kind TEXT NOT NULL, ext TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY, session_id TEXT NOT NULL, source TEXT NOT NULL,
      preset_id TEXT NOT NULL REFERENCES presets(id), title TEXT NOT NULL, thumbnail TEXT,
      status TEXT NOT NULL, progress INTEGER NOT NULL DEFAULT 0, error TEXT,
      file TEXT, created_at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS jobs_session ON jobs (session_id, created_at DESC);
  `);
  const upsert = d.prepare(
    "INSERT INTO presets VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET label=excluded.label",
  );
  d.exec("BEGIN");
  for (const p of PRESETS) upsert.run(p.id, p.label, p.kind, p.ext); // fixed 10-row seed, once per boot
  d.exec("COMMIT");
  // Jobs cannot survive a restart.
  d.exec("UPDATE jobs SET status='failed', error='Server restarted' WHERE status IN ('queued','processing')");
  return (g.__db = d);
}

type Row = Record<string, string | number | null>;

const SELECT = `SELECT j.*, p.label AS p_label, p.kind AS p_kind, p.ext AS p_ext
  FROM jobs j JOIN presets p ON p.id = j.preset_id`;

const toJob = (r: Row): Job => ({
  id: r.id as string,
  source: r.source as Job["source"],
  title: r.title as string,
  thumbnail: r.thumbnail as string | null,
  status: r.status as JobStatus,
  progress: r.progress as number,
  error: r.error as string | null,
  downloadable: Boolean(r.file),
  createdAt: r.created_at as number,
  preset: {
    id: r.preset_id as string,
    label: r.p_label as string,
    kind: r.p_kind as "video" | "audio",
    ext: r.p_ext as Job["preset"]["ext"],
  },
});

export function insertJob(j: {
  id: string; sid: string; source: string; presetId: string; title: string; thumbnail: string | null;
}) {
  db()
    .prepare(
      `INSERT INTO jobs (id, session_id, source, preset_id, title, thumbnail, status, created_at)
       VALUES (?,?,?,?,?,?,'queued',?)`,
    )
    .run(j.id, j.sid, j.source, j.presetId, j.title, j.thumbnail, Date.now());
}

export function updateJob(
  id: string,
  p: { status: JobStatus; progress: number; error?: string | null; file?: string | null },
) {
  db()
    .prepare("UPDATE jobs SET status=?, progress=?, error=?, file=? WHERE id=?")
    .run(p.status, p.progress, p.error ?? null, p.file ?? null, id);
}

/** Offset pagination with total in the same query (window function). */
export function listJobs(sid: string, q: string, page: number, pageSize: number) {
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = db()
    .prepare(
      `SELECT *, COUNT(*) OVER() AS total FROM (${SELECT}
         WHERE j.session_id = ? AND (j.title LIKE ? ESCAPE '\\' OR p.label LIKE ? ESCAPE '\\'))
       ORDER BY created_at DESC, id LIMIT ? OFFSET ?`,
    )
    .all(sid, like, like, pageSize, (page - 1) * pageSize) as Row[];
  return { items: rows.map(toJob), total: rows.length ? Number(rows[0].total) : 0 };
}

export function jobsByIds(sid: string, ids: string[]) {
  if (!ids.length) return [];
  const marks = ids.map(() => "?").join(",");
  return (db().prepare(`${SELECT} WHERE j.session_id=? AND j.id IN (${marks})`).all(sid, ...ids) as Row[]).map(toJob);
}

export function jobFile(sid: string, id: string) {
  return db().prepare("SELECT file, title FROM jobs WHERE id=? AND session_id=? AND status='done'").get(id, sid) as
    | { file: string | null; title: string }
    | undefined;
}

export function activeCount(sid: string) {
  const r = db()
    .prepare("SELECT COUNT(*) AS n FROM jobs WHERE session_id=? AND status IN ('queued','processing')")
    .get(sid) as { n: number };
  return Number(r.n);
}

export function deleteHistory(sid: string) {
  return db()
    .prepare("DELETE FROM jobs WHERE session_id=? AND status IN ('done','failed') RETURNING id")
    .all(sid)
    .map((r) => (r as { id: string }).id);
}

export function expire(fileCutoff: number, rowCutoff: number) {
  db().prepare("UPDATE jobs SET file=NULL WHERE created_at < ? AND status='done'").run(fileCutoff);
  db().prepare("DELETE FROM jobs WHERE created_at < ? AND status IN ('done','failed')").run(rowCutoff);
}
