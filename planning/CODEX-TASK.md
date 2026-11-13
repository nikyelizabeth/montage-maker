## STATE (updated 2026-11-13 by Claude)
Last commit: 30703eea SEC-ephemeral-encrypted-scratch cp1 (cp2a commit follows)
Done: cp1; cp2a thumbs/frameStrip/waveform/photo proxies via runFfmpegBuffer (stdout) — no plaintext file
Next action: cp3 Cache-Control no-store on mmlib responses; cp4 SECURITY.md; then queue follow-up for cp2b (video/audio proxies, outputStaging in extract.ts/outputs.ts, privateJobDir in jobs.ts/estimate.ts: need seekable FFmpeg output -> design needed).
Remaining plaintext (cp2b): video/audio/alpha-motion proxies (stagingTemp), conversion outputs (outputStaging), export intermediates (privateJobDir).
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Model: sonnet
Id: SEC-ephemeral-encrypted-scratch
Release: 1.6.11
Lane: A
Size: large
Depends: 3600s3a
Owns: src/main/library/access.ts, src/main/privateRender.ts, src/main/thumbs.ts, src/main/proxies.ts, src/main/frameStrip.ts, src/main/animatedWebp.ts, protocol handler for mmlib (Cache-Control), tests, docs/SECURITY.md
Must-not-touch: MMENC2 format, key handling rules
Design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.3

Goal: every derived file made from protected content that must touch disk is MMENC2-encrypted under a per-session random key held only in memory (crypto-erase on lock/quit); replace `stagingTemp`, `outputStaging`, `privateJobDir` plaintext use; make thumbnails/proxies/peaks use pipes or memory instead of plaintext intermediates.

Checkpoints
1. Session scratch key + helper (create/open/destroy; key destroyed on lock and quit). Done when: after lock a scratch file cannot be opened.
2. Convert each item in the design table. Done when: marker scan test (preview, export, convert, split, thumbnails, proxies, waveform) finds no plaintext under %TEMP% or app data.
3. `Cache-Control: no-store` on protected media responses; test that the Chromium cache holds no marker bytes.
4. SECURITY.md "Where unencrypted copies can exist" item 2 and 3 rewritten truthfully.
