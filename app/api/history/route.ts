import { z } from "zod";
import { deleteHistory, listJobs } from "@/lib/db";
import { ApiError, json, rateLimit, requireCsrf, requireSession, route } from "@/lib/http";
import { forget, startCleanup } from "@/lib/jobs";

export const dynamic = "force-dynamic";

const Query = z.object({
  q: z.string().max(100).default(""),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(20).default(5),
});

export const GET = route(async (req) => {
  await rateLimit(req, "history");
  const sid = requireSession(req);
  const p = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!p.success) throw new ApiError(400, "bad_request", "Invalid search parameters.");
  startCleanup();
  const { q, page, pageSize } = p.data;
  return json(req, { ...listJobs(sid, q, page, pageSize), page, pageSize });
});

export const DELETE = route(async (req) => {
  await rateLimit(req, "history");
  const sid = requireCsrf(req);
  const ids = deleteHistory(sid);
  await forget(sid, ids);
  return json(req, { deleted: ids.length });
});
