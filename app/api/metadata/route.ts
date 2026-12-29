import { z } from "zod";
import { ApiError, json, rateLimit, requireCsrf, route } from "@/lib/http";
import { getMetadata, parseVideoId } from "@/lib/youtube";

const Body = z.object({ url: z.string().trim().min(1).max(500) });

export const POST = route(async (req) => {
  await rateLimit(req, "metadata");
  requireCsrf(req);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  const id = parsed.success ? parseVideoId(parsed.data.url) : null;
  if (!id) throw new ApiError(400, "bad_url", "Paste a valid YouTube video link.");
  return json(req, await getMetadata(id));
});
