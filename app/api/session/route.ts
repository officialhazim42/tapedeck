import { cookie, csrfFor, json, newSessionId, rateLimit, readCookie, route } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  await rateLimit(req, "session");
  const existing = readCookie(req, "sid");
  const sid = existing && /^[a-f0-9]{48}$/.test(existing) ? existing : newSessionId();
  const token = csrfFor(sid);
  const headers = new Headers();
  headers.append("Set-Cookie", cookie("sid", sid, "/api", 86_400));
  headers.append("Set-Cookie", cookie("csrf", token, "/api", 86_400));
  return json(req, { csrfToken: token }, 200, headers);
});
