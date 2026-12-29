// ffmpeg / yt-dlp execution hooks. Argument arrays only; no shell, no user text in commands.
import { spawn } from "node:child_process";
import { open, readdir } from "node:fs/promises";
import path from "node:path";
import { env } from "./env";
import type { Preset } from "./presets";
import { canonicalUrl, childEnv } from "./youtube";

type OnProgress = (percent: number) => void;

function run(cmd: string, args: string[], cwd: string, onLine?: (l: string) => void, timeoutMs = 15 * 60_000) {
  return new Promise<string>((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, env: childEnv(cwd), timeout: timeoutMs, killSignal: "SIGKILL" });
    let out = "", err = "", buf = "";
    child.stdout.on("data", (d) => {
      buf += d;
      const lines = buf.split(/\r?\n/);
      buf = lines.pop()!;
      for (const l of lines) onLine?.(l);
      if (out.length < 10_000) out += d;
    });
    child.stderr.on("data", (d) => (err = (err + d).slice(-2000)));
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve(out) : reject(new Error(`${path.basename(cmd)} exit ${code}: ${err}`))));
  });
}

/**
 * Identify the container from its magic bytes and pin ffmpeg's demuxer to it.
 * This blocks playlist formats (HLS, concat) that could make ffmpeg read other files or URLs.
 */
export async function sniffContainer(file: string): Promise<"mov" | "matroska" | null> {
  const fh = await open(file, "r");
  try {
    const b = Buffer.alloc(12);
    await fh.read(b, 0, 12, 0);
    if (b.readUInt32BE(0) === 0x1a45dfa3) return "matroska";
    if (["ftyp", "moov", "mdat", "wide", "free", "skip"].includes(b.toString("latin1", 4, 8))) return "mov";
    return null;
  } finally {
    await fh.close();
  }
}

export function codecArgs(p: Preset): string[] {
  switch (p.ext) {
    case "mp3": return ["-vn", "-c:a", "libmp3lame", "-b:a", `${p.bitrate}k`];
    case "m4a": return ["-vn", "-c:a", "aac", "-b:a", `${p.bitrate}k`];
    case "wav": return ["-vn", "-c:a", "pcm_s16le"];
    case "mp4": return ["-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac"];
    case "webm": return ["-c:v", "libvpx-vp9", "-deadline", "realtime", "-cpu-used", "8", "-c:a", "libopus"];
  }
}

const FF_BASE = ["-hide_banner", "-loglevel", "error", "-nostdin", "-y", "-progress", "pipe:1"];

const ffProgress = (duration: number, on: OnProgress) => (line: string) => {
  const m = line.match(/^out_time_us=(\d+)/);
  if (m && duration > 0) on(Math.min(99, (Number(m[1]) / 1e6 / duration) * 100));
};

export class UserError extends Error {}

export async function convertUpload(input: string, dir: string, preset: Preset, on: OnProgress) {
  const demuxer = await sniffContainer(input);
  if (!demuxer) throw new UserError("That file is not a valid MP4, MOV, MKV or WebM video.");
  const safeInput = ["-protocol_whitelist", "file", "-f", demuxer];

  const probe = await run(env.ffprobe,
    ["-v", "error", ...safeInput, "-show_entries", "format=duration:stream=codec_type", "-of", "json", input], dir)
    .catch(() => { throw new UserError("The file could not be read. It may be damaged."); });
  const info = JSON.parse(probe) as { format?: { duration?: string }; streams?: { codec_type: string }[] };
  if (!info.streams?.some((s) => s.codec_type === "audio")) throw new UserError("This video has no audio track.");
  const duration = Number(info.format?.duration) || 0;
  if (duration > env.maxDuration) throw new UserError(`Videos are limited to ${Math.round(env.maxDuration / 60)} minutes.`);

  const out = path.join(dir, `output.${preset.ext}`);
  await run(env.ffmpeg, [...FF_BASE, ...safeInput, "-i", input, "-t", String(env.maxDuration), ...codecArgs(preset), out],
    dir, ffProgress(duration, on));
  return out;
}

/** Stub mode: a 5-second test pattern and tone, so the whole pipeline is demonstrable. */
export async function convertStub(dir: string, preset: Preset, on: OnProgress) {
  const out = path.join(dir, `output.${preset.ext}`);
  const inputs = ["-f", "lavfi", "-i", "sine=frequency=440:duration=5"];
  if (preset.kind === "video") {
    inputs.unshift("-f", "lavfi", "-i", `testsrc2=size=${Math.round((preset.height! * 16) / 9 / 2) * 2}x${preset.height}:rate=24:duration=5`);
  }
  await run(env.ffmpeg, [...FF_BASE, ...inputs, ...codecArgs(preset), "-shortest", out], dir, ffProgress(5, on));
  return out;
}

export async function downloadYoutube(videoId: string, dir: string, preset: Preset, on: OnProgress) {
  const h = preset.height;
  const format =
    preset.kind === "audio"
      ? ["-f", "ba/b", "-x", "--audio-format", preset.ext, ...(preset.bitrate ? ["--audio-quality", `${preset.bitrate}K`] : [])]
      : preset.ext === "mp4"
        ? ["-f", `bv*[height<=${h}][ext=mp4]+ba[ext=m4a]/b[height<=${h}][ext=mp4]/bv*[height<=${h}]+ba/b[height<=${h}]`,
           "--merge-output-format", "mp4", "--remux-video", "mp4"]
        : ["-f", `bv*[height<=${h}][ext=webm]+ba[ext=webm]/b[height<=${h}][ext=webm]`, "--merge-output-format", "webm"];
  let best = 0;
  await run(env.ytdlp, [
    "--ignore-config", "--no-playlist", "--no-cache-dir", "--newline", "--js-runtimes", env.jsRuntime,
    "--socket-timeout", "20", "--max-filesize", `${env.maxUploadMb}M`,
    "--match-filters", `!is_live & duration<=${env.maxDuration}`,
    "--ffmpeg-location", env.ffmpeg,
    "--progress-template", "download:PROG %(progress._percent_str)s",
    "-o", "output.%(ext)s", ...format, "--", canonicalUrl(videoId),
  ], dir, (line) => {
    const m = line.match(/^PROG\s+([\d.]+)%/);
    if (m) on((best = Math.max(best, Number(m[1]) * 0.9)));
  });
  const found = (await readdir(dir)).find((f) => f === `output.${preset.ext}`);
  if (!found) throw new UserError("Nothing was produced. The video may exceed the length or size limit.");
  const out = path.join(dir, found);
  return out;
}
