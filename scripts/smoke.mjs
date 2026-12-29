// End-to-end check against a running server: npm test (BASE_URL defaults to localhost:3000).
// Needs ffmpeg on PATH and YOUTUBE_PROVIDER=stub.
import { execFileSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const jar = new Map();
const cookies = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");

async function call(url, init = {}) {
  const res = await fetch(BASE + url, { ...init, headers: { cookie: cookies(), origin: BASE, ...init.headers } });
  for (const c of res.headers.getSetCookie()) {
    const [k, v] = c.split(";")[0].split("=");
    jar.set(k, v);
    assert.match(c, /HttpOnly; Secure; SameSite=Lax/);
  }
  return res;
}
const pass = (m) => console.log("  ok", m);

async function finish(id) {
  for (let i = 0; i < 120; i++) {
    const { jobs } = await (await call(`/api/convert?ids=${id}`)).json();
    if (["done", "failed"].includes(jobs[0].status)) return jobs[0];
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("job timed out");
}

const health = await (await call("/api/health")).json();
assert.equal(health.status, "ok");
pass(`health (cache: ${health.cache})`);

const { csrfToken } = await (await call("/api/session")).json();
const post = (url, body, headers = {}) =>
  call(url, { method: "POST", headers: { "x-csrf-token": csrfToken, "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
pass("session cookies are HttpOnly, Secure, SameSite=Lax");

assert.equal((await post("/api/metadata", {}, { "x-csrf-token": "nope" })).status, 403);
assert.equal((await post("/api/metadata", {}, { origin: "https://evil.example" })).status, 403);
pass("CSRF token and Origin enforced");

for (const url of ["https://evil.example/watch?v=dQw4w9WgXcQ", "file:///etc/passwd", "https://youtube.com/watch?v=$(id)", "--exec=id"]) {
  assert.equal((await post("/api/metadata", { url })).status, 400, url);
}
pass("hostile URLs rejected");

const url = "https://youtu.be/dQw4w9WgXcQ";
const meta = await (await post("/api/metadata", { url })).json();
assert.equal((await (await post("/api/metadata", { url })).json()).cached, true);
assert.ok(meta.formats.length);
pass("metadata returned, second lookup cached");

const made = await post("/api/convert", { url, presetId: "mp3-192" });
assert.equal(made.status, 202);
const yt = await finish((await made.json()).job.id);
assert.equal(yt.status, "done", yt.error);
assert.ok((await (await call(`/api/download/${yt.id}`)).arrayBuffer()).byteLength > 1000);
pass("stub YouTube job converted and downloaded");

const sample = path.join(tmpdir(), `smoke-${process.pid}.mp4`);
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc=duration=2:size=128x72", "-f", "lavfi", "-i", "sine=duration=2", "-shortest", sample]);
const upload = (body, name) =>
  call(`/api/convert?name=${name}&presetId=wav`, { method: "POST", headers: { "x-csrf-token": csrfToken, "content-type": "application/octet-stream" }, body });
const up = await upload(readFileSync(sample), "holiday.mp4");
assert.equal(up.status, 202);
const done = await finish((await up.json()).job.id);
assert.equal(done.status, "done", done.error);
const wav = Buffer.from(await (await call(`/api/download/${done.id}`)).arrayBuffer());
assert.equal(wav.toString("ascii", 0, 4), "RIFF");
rmSync(sample);
pass("uploaded MP4 converted to WAV");

const evil = await upload("#EXTM3U\n#EXTINF:1,\nfile:///etc/passwd\n", "evil.mp4");
const bad = await finish((await evil.json()).job.id);
assert.equal(bad.status, "failed");
pass("playlist disguised as MP4 refused");

const hist = await (await call("/api/history?q=holiday")).json();
assert.equal(hist.total, 1);
const paged = await (await call("/api/history?pageSize=2&page=2")).json();
assert.equal(paged.total, 3);
assert.equal(paged.items.length, 1);
pass("history search and pagination");

// Brotli is added by the reverse proxy, so it is only checked when testing through it.
if (process.env.EXPECT_BROTLI) {
  for (const u of ["/", "/api/history?pageSize=20"]) {
    const r = await call(u, { headers: { "accept-encoding": "br" } });
    assert.equal(r.headers.get("content-encoding"), "br", u);
    assert.ok((await r.text()).length > 100); // decodes correctly
  }
  pass("Brotli on pages and API");
}

const stranger = await fetch(`${BASE}/api/download/${done.id}`, { headers: { cookie: `sid=${"a".repeat(48)}` } });
assert.equal(stranger.status, 404);
pass("other sessions cannot download");

let limited;
for (let i = 0; i < 25 && !limited; i++) {
  const r = await post("/api/metadata", { url });
  if (r.status === 429) limited = r;
}
assert.ok(limited && Number(limited.headers.get("retry-after")) > 0);
pass("429 with Retry-After");
console.log("All checks passed.");
