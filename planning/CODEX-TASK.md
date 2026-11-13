## STATE (updated 2026-11-13 by Claude)
Last commit: (checkpoint 1 commit pending) SEC-ephemeral-encrypted-scratch cp1
Done: cp1 (src/main/scratch.ts + test/scratch.test.ts, destroyed from clearStaging on lock/quit)
Next action: cp2 convert thumbs.ts, frameStrip.ts, proxies.ts (FFmpeg to pipe:1 or scratch) then extract.ts/outputs.ts/jobs.ts privateJobDir; then cp3 Cache-Control no-store on mmlib responses; cp4 SECURITY.md.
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
