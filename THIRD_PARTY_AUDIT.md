# Third-party audit

Audited 29 December 2026 against `package-lock.json`. `npm audit` reported 0 known vulnerabilities on that date.

**No analytics, advertising, tracking or session-replay SDKs are included.** No web fonts or third-party scripts are loaded; the Content-Security-Policy restricts scripts and connections to this origin.

## Direct runtime dependencies

| Package | Version | Purpose | License |
|---|---|---|---|
| next | 16.5.3 | App framework, routing, image optimisation | MIT |
| react | 19.3.1 | UI | MIT |
| react-dom | 19.3.1 | DOM rendering | MIT |
| ioredis | 5.11.1 | Redis cache and rate limiter | MIT |
| zod | 4.6.7 | Request validation | MIT |

## Development only

| Package | Version | Purpose | License |
|---|---|---|---|
| typescript | 5.9.3 | Type checking | Apache-2.0 |
| @types/node | 22.20.8 | Node types | MIT |
| @types/react | 19.3.4 | React types | MIT |
| @types/react-dom | 19.3.0 | React DOM types | MIT |

## Transitive dependencies

| Package(s) | Purpose | License |
|---|---|---|
| @next/env | Env file loading | MIT |
| @next/swc-* (per platform) | Compiler | MIT |
| @next/safe-image-optimization(-*) | Image processing for next/image | MIT |
| sharp, @img/sharp-* (optional) | Image resizing and WebP encoding | Apache-2.0; some platform builds also LGPL-3.0-or-later / MIT |
| @img/sharp-libvips-* (optional) | libvips native library | LGPL-3.0-or-later |
| @img/colour | Colour handling for sharp | MIT |
| @emnapi/runtime (optional) | WASM runtime support | MIT |
| @swc/helpers | Compiled-code helpers | Apache-2.0 |
| tslib | TypeScript helpers | 0BSD |
| postcss, nanoid, picocolors, source-map-js | CSS processing at build time | MIT, MIT, ISC, BSD-3-Clause |
| styled-jsx, client-only, scheduler | Next/React internals | MIT |
| caniuse-lite | Browser support data | CC-BY-4.0 |
| baseline-browser-mapping | Browser target data | Apache-2.0 |
| detect-libc, semver | Native binary selection | Apache-2.0, ISC |
| @ioredis/commands, redis-parser, redis-errors, standard-as-callback | Redis client internals | MIT |
| cluster-key-slot, denque | Redis client internals | Apache-2.0 |
| debug, ms | Debug logging (silent unless DEBUG is set) | MIT |
| csstype, undici-types | Type definitions (dev) | MIT |

## External programs (installed by the operator, not bundled)

| Program | Purpose | License | Network |
|---|---|---|---|
| ffmpeg / ffprobe | Conversion | LGPL-2.1+ or GPL, depending on build (libx264 builds are GPL) | None: input is restricted to local files |
| yt-dlp (+ yt-dlp-ejs) | YouTube lookup and download | Unlicense; bundled components of some builds vary | YouTube |
| Node.js | Runtime and yt-dlp's JavaScript runtime | MIT | — |
| Redis | Optional cache | 8.x: choice of RSALv2, SSPLv1 or AGPLv3 (Valkey is a BSD alternative) | Local |
| Nginx + brotli module | Reverse proxy | BSD-2-Clause | — |

## Notes

- Next.js has its own anonymous **CLI telemetry** (build machine, not visitors). Disable it with `npx next telemetry disable` or `NEXT_TELEMETRY_DISABLED=1`.
- Re-audit after dependency updates: `npm audit` and review `package-lock.json`.
