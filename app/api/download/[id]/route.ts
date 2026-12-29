import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { z } from "zod";
import { jobFile } from "@/lib/db";
import { ApiError, rateLimit, requireSession, route } from "@/lib/http";

export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = {
  mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav",
};

export const GET = route(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await rateLimit(req, "download");
  const sid = requireSession(req);
  const id = z.uuid().safeParse((await ctx.params).id);
  const row = id.success ? jobFile(sid, id.data) : undefined;
  const info = row?.file ? await stat(row.file).catch(() => null) : null;
  if (!row?.file || !info) throw new ApiError(404, "gone", "This file has expired or does not exist.");

  const ext = row.file.split(".").pop()!;
  const name = `${row.title.replace(/\.(mp4|mkv|mov|webm)$/i, "").replace(/[^\p{L}\p{N} ._-]+/gu, "").trim().slice(0, 80) || "tape"}.${ext}`;
  return new Response(Readable.toWeb(createReadStream(row.file)) as ReadableStream, {
    headers: {
      "Content-Type": TYPES[ext] ?? "application/octet-stream",
      "Content-Length": String(info.size),
      "Content-Disposition": `attachment; filename="tape.${ext}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "private, no-store",
    },
  });
});
