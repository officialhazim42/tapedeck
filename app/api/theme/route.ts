import { z } from "zod";
import { ApiError, cookie, json, rateLimit, requireCsrf, route } from "@/lib/http";

const Body = z.object({ theme: z.enum(["light", "dark"]) });

export const POST = route(async (req) => {
  await rateLimit(req, "session");
  requireCsrf(req);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new ApiError(400, "bad_request", "Unknown theme.");
  const headers = new Headers();
  headers.set("Set-Cookie", cookie("theme", parsed.data.theme, "/", 31_536_000));
  return json(req, { ok: true }, 200, headers);
});
