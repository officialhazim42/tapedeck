# TapeDeck

A free, skeuomorphic converter for YouTube links and local video files.
By Hazim Bashir Faqeer · [haxim.vercel.app](https://haxim.vercel.app) · hazimbashir.dev@gmail.com

## Before you go public

- **YouTube's Terms of Service restrict downloading.** Public downloader sites can receive takedown notices and be dropped by hosts, registrars or ad and payment providers. Get legal advice for your country. The local-file converter does not carry this particular risk.
- YouTube often blocks or challenges data-centre IP addresses, so lookups that work at home may fail on a server.
- The default `YOUTUBE_PROVIDER=stub` shows demo metadata and produces a 5-second test clip.

## Local setup

Needs Node 22.13+ (24 recommended) and `ffmpeg`/`ffprobe`. Redis is optional.

```bash
npm ci
cp .env.example .env.local
npm run dev            # http://localhost:3000
```

For real YouTube mode install `pip install "yt-dlp[default]"` and set `YOUTUBE_PROVIDER=yt-dlp`.
Keep yt-dlp updated; YouTube changes break old versions.

Session cookies are `Secure`. Chrome and Firefox accept them on `http://localhost`; Safari, or a LAN IP over plain HTTP, will not. Use HTTPS there.

## Test

```bash
npm run typecheck && npm run build
APP_SECRET=$(openssl rand -hex 32) npm start     # terminal 1
npm test                                          # terminal 2 (stub mode)
```

Restart the server between test runs, or wait a minute, because the test trips the rate limit.
Through Nginx: `BASE_URL=http://localhost:8080 EXPECT_BROTLI=1 npm test`.

## Deploy with Docker (recommended)

```bash
printf 'APP_SECRET=%s\nAPP_ORIGIN=https://your.domain\nYOUTUBE_PROVIDER=stub\n' "$(openssl rand -hex 32)" > .env
docker compose up -d --build     # Nginx on :8080
```

Terminate TLS in front of port 8080. The bundled Nginx overwrites `X-Real-IP` with the connecting address; if another proxy sits in front, configure `real_ip` in `deploy/nginx.conf`, otherwise everyone shares that proxy's rate limit.

### Vercel

**Full conversion does not fit Vercel's serverless model**: it has small request bodies, short-lived functions, no persistent disk, no bundled ffmpeg/yt-dlp, and this app keeps its queue in process memory. Use Vercel only for a UI preview; run the app on a VPS or container host. Vercel applies Brotli at its edge without configuration.

## Layout

```
app/            pages, legal route [doc], globals.css (design system), api/*
components/     Workbench, YoutubeDeck, Dropzone, HistoryPanel, Header, Footer, modals
hooks/          useDebouncedValue (300 ms)
lib/            env, cache, http (limits, cookies, CSRF), db, jobs, media, youtube, presets
public/assets/  WebP images (regenerate: scripts/gen-assets.py)
deploy/         Nginx + Brotli
scripts/        smoke test
```

## API

| Route | Methods | Purpose |
|---|---|---|
| `/api/session` | GET | Issues `sid` and `csrf` cookies, returns the CSRF token |
| `/api/metadata` | POST `{url}` | Video details and formats |
| `/api/convert` | POST | JSON `{url,presetId}`, or raw file body with `?name=&presetId=` |
| `/api/convert?ids=` | GET | Batched job status |
| `/api/history` | GET, DELETE | Search and paginate (`q`, `page`, `pageSize`), erase |
| `/api/download/:id` | GET | Finished file, owner session only |
| `/api/theme` | POST | Sets the theme cookie |
| `/api/health` | GET | Cache backend and tool availability |

## Requirement map

| Requirement | Where |
|---|---|
| Redis cache with TTL and memory fallback | `lib/cache.ts` (metadata 1 h, job status 2–10 min) |
| 300 ms debounce | `hooks/useDebouncedValue.ts`: history search, format filter |
| Lazy loading | `next/dynamic` for history panel, history items, legal dialog; lazy images |
| WebP | `public/assets/*.webp`; `images.formats` in `next.config.ts` |
| Pagination | offset, server-side: `listJobs` in `lib/db.ts` |
| No N+1 | one JOIN with `COUNT(*) OVER()`; status uses one `MGET` + one `IN` query |
| Brotli | `deploy/nginx.conf`; Vercel edge. `compress: true` is **gzip only**, and Next strips `Content-Encoding` from route handlers |
| Skeletons, empty states | `HistorySkeleton`, `YoutubeDeck`, `EmptyDeck` |
| Optimistic UI with rollback | `start()` in `components/Workbench.tsx` |
| Layout stability | fixed aspect ratios, reserved message slots and history rows |
| Keyboard | native buttons, radios (arrow keys) and `<dialog>` (Escape); focus rings |
| Reduced motion | end of `globals.css` |
| Rate limits, 429, Retry-After | sliding window in `lib/cache.ts`, limits in `lib/http.ts` |
| Cookies | `HttpOnly; Secure; SameSite=Lax`; `sid`/`csrf` path `/api`, `theme` path `/` |
| Command safety | argument arrays, URL rebuilt from a validated ID, ffmpeg demuxer pinned by magic bytes |

## Limits of this design

- Run **one** app instance: the job queue and SQLite file are local. Jobs running during a restart are marked failed.
- With `TRUST_PROXY=false`, all visitors share one rate-limit bucket.
- History is tied to a browser cookie that lasts 24 hours.
- Set a disk quota on the data volume; uploads and results live there until cleanup.
- The `script-src` policy allows inline scripts, which Next.js needs without a nonce setup.
- `node:sqlite` prints an "experimental" warning on Node 22.
