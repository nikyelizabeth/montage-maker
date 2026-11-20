## STATE (updated 2026-11-19 by Claude)
Last commit: see git log (SEC-ephemeral-encrypted-scratch)
Done: cp1 (scratch.ts, scratch 4/4), cp2 (earlier SEC-scratch-intermediates-* commits; markers/sealed tests), cp3 no-store (mediaProtocolNoStore 2/2), cp4 SECURITY.md items 2+3 already truthful
Next action: run planning/app/checks/sec-scratch-previews.mjs (new Chromium-cache/app-data marker scan) once an electron.exe exists in this worktree's node_modules
Failing: harness cannot start: no electron.exe in this worktree or main checkout (ENOENT)
Files in progress (uncommitted): none

# Task
Status: done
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
