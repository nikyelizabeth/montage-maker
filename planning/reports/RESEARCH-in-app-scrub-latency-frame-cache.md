# RESEARCH-in-app-scrub-latency-frame-cache (3514kb) — report

Agent: claude-opus
Result: done
Date: 2026-11-11 (all runs non-QUIET → indicative)

Journey status: no journey changed. Harness/research only; no product code (src/ untouched), no format or default changes.

## What and why
3514k showed that an in-process MMFC zstd frame cache fetches frames in 4–18 ms, but it was compared only with per-process
FFmpeg fetches. The manager's Stage 2 rule needs a measured win in the app's real scrub path. This task measured the app's
`<video>` scrub path and an MMFC path drawn in the same app window, using the same patterns and timing.

## Tool
`npm run cache:bench -- --part scrub [--mode video|mmfc|both] [--sizes 540,1080] [--rounds 3]`, which runs
planning/app/checks/scrub-latency.mjs (new; dispatched from cache-bench.mjs, so package.json is unchanged). It starts the isolated
app through lib/fresh.mjs and keeps one persistent CDP session on the app window.
- `<video>`: H.264 made with the exact proxies.ts make() args (PROXY_SHORT 540; 1080 for the 1080p row). Timed from
  `currentTime =` to `requestVideoFrameCallback`; `seeked` is recorded too.
- MMFC: zstd-1 + index + crc32 (the 3514k format). A harness-only 127.0.0.1 HTTP server in the Node process reads, checks the CRC
  and decompresses each frame per request. In the page: `fetch` → `VideoFrame`(I420) + `drawImage`, or `putImageData` for RGBA →
  first rAF. The app CSP (connect-src 'self') blocks loopback, so the harness session sets `Page.setBypassCSP` and reloads the
  window. This is harness only; the product CSP is unchanged.
- Patterns: 3 rounds × (30 forward steps, 30 backward steps, 12 seeded random seeks, 2 s backward drag = 60 targets at 30/s).
  Frame accuracy is checked on every shown frame.

## Results (median / p95 ms; full table in planning/reports/scrub-latency.md; second of two full runs, which agreed within ~3 ms)
| Path | forward | backward | random | drag (shown) |
|---|---|---|---|---|
| `<video>` 540p | 3.1 / 4.8 | 3.1 / 5.1 | 2.7 / 5.0 | 3.1 / 4.8 (100 %) |
| `<video>` 1080p | 2.9 / 4.9 | 3.0 / 4.9 | 2.9 / 4.5 | 3.5 / 5.1 (100 %) |
| MMFC yuv420p 540p | 6.9 / 26.9 | 6.7 / 26.8 | 6.7 / 22.7 | 8.2 / 28.8 (100 %) |
| MMFC yuv420p 1080p | 14.1 / 32.4 | 11.6 / 31.9 | 11.6 / 27.2 | 12.6 / 30.1 (100 %) |
| MMFC rgba 540p | 13.5 / 29.5 | 14.7 / 35.6 | 11.4 / 28.0 | 13.4 / 33.5 (100 %) |
| MMFC rgba 1080p | 32.3 / 48.3 | 32.0 / 50.6 | 32.5 / 46.7 | 32.0 / 50.0 (100 %) |

Every shown frame was the requested one. The only misses were 2 of 36 random `<video>` seeks per size, which timed out; both were
repeat targets (the frame already on screen, so no new frame is presented). The second run marks these explicitly
(`repeatTimeouts: 2` of `repeatTargets: 2`).

## Decisions
- CP3 decision row: **"MMFC beats `<video>` proxy p95 backward-step latency by ≥ 2× at 1080p": NO.** `<video>` 4.9 ms vs
  MMFC 31.9 ms, about 6.5× slower. → **Stage 2 frame cache not justified.** No proposed tasks were written (task rule:
  "If no, record ... and stop").
- Codex decision: the transport (loopback HTTP) adds about 7–8 ms at 1080p, which product IPC would reduce. The server
  decompress alone (~3 ms median) already matches the whole `<video>` path, though, so a ≥ 2× win is out of reach with any transport.
  Recorded in the doc so this is not re-litigated.

## CP4 headroom re-run (`npm run codec:interop -- --headroom --seconds 30 --song 8 --cases none,h264-16video`, 3×)
| Run | none: played / overruns / late / missing / xruns | 16 × `<video>`: played / overruns / late / missing / xruns | frames / dropped | worst rAF gap |
|---|---|---|---|---|
| r1 | 30.032 s / 0 / 0 / 0 / 0 | 30.037 s / 0 / 0 / 0 / 0 | 15689 / 0 | 25 ms |
| r2 | 30.027 s / 0 / 0 / 0 / 0 | 30.032 s / 0 / 0 / 0 / 0 | 15685 / 0 | 25 ms |
| r3 | 30.011 s / 0 / 0 / 0 / 0 | 30.016 s / 0 / 0 / 0 / 0 | 15688 / 0 | 33 ms |
The "fetch failed" from 3514k did not recur in 3 runs, so there is no app log to attach (planning/reports/codec-headroom-3514kb-r1..r3.md/json).

## Commits
- 9f612d8 cp1: scrub-latency.mjs + `<video>` results (scrub-latency-video.json)
- 434a587a cp2: MMFC results (scrub-latency-mmfc.json, scrub-latency.md)
- 85c64ee8 cp3: decision row, docs/benchmarks/media-cache-intermediate.md section 6
- final commit: cp4 headroom ×3 + this report + log

## Tests
No product/TypeScript code changed (the new files are harness .mjs and docs), so `npm run typecheck` / `npm test` were not run.
The harness runs above are the evidence; their output is quoted in the tables.

## Deviations / notes
- Not QUIET: every number is indicative. The `<video>` result is ~6× better at p95, so it is far outside run-to-run noise (two full runs agreed).
- Frames came from the OS file cache (as in 3514k).
- Smoke-run outputs planning/reports/scrub-latency-{video,mmfc}-smoke.json and scrub-latency-smoke.md are left uncommitted
  (ignored path). Manager: delete if unwanted.
- Temp media remain in %TEMP%\mm-scrub-latency (~1.2 GB, mostly the 1080p RGBA MMFC file). Manager: delete if unwanted.

## Follow-ups
None required by this task. Stage 2 is closed for scrubbing. The export-graph proposal from 3514k stands on its own.
