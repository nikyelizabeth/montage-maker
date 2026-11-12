# PROTO-live-frame-sharing-spout (3514p)

Agent: claude-opus
Result: done
Date: 2026-11-11

Journey status: no journey stage changes (prototype and design only; nothing user-visible, shipped app untouched).

## What and why
Owner 2026-11-09: share Mirage's live picture with OBS/Resolume/TouchDesigner without encoding. Built a clean-room Spout2-protocol
sender + receiver (D3D11, separate processes) to measure the real cost, including the bridge from the NT-handle texture Electron 45's
offscreen `useSharedTexture` hands out, and a CPU readback baseline (what NDI-style paths pay). Wrote the design, audio options,
NDI/virtual-camera/Syphon relation and the release recommendation.

Files:
- `planning/app/checks/spout-proto/spout_proto.cpp`, `CMakeLists.txt`, `spout-bench.test.mjs` (not shipped; builds into %TEMP%)
- `planning/reports/spout-proto-results.json` (raw results)
- `planning/design/LIVE-FRAME-SHARING.md` (design + measured table + audio options + release slot)
- `docs/legal/LICENCE-ACTIONS.md` row C9 (Spout2 BSD-2 to verify before vendoring, Syphon, NDI licence-gated)
- `planning/queue-gated/3514pb-FEATURE-share-picture-spout.md` (product build, gated)

## Evidence
`node --import ./test/ts-hooks.mjs --test planning/app/checks/spout-proto/spout-bench.test.mjs` -> tests 1, pass 1, fail 0 (29.9 s).
Host i9-10900K, 32 GB, RTX 4080. 60 fps, 6 s, 360 frames per case, full-frame noise content:

| Case | GPU share copy median | Sender CPU median | Received / gaps / bad | Latency median / p95 |
|---|---|---|---|---|
| 1080p60 direct | 0.0105 ms | 0.029 ms | 301 / 0 / 0 | 1.30 / 2.41 ms |
| 1080p60 bridge | 0.0105 ms | 0.082 ms (+0.097 ready-wait) | 301 / 0 / 0 | 1.59 / 2.65 ms |
| 2160p60 direct | 0.053 ms | 0.029 ms | 301 / 0 / 0 | 1.38 / 2.60 ms |
| 2160p60 bridge | 0.047 ms | 0.089 ms (+0.177 ready-wait) | 301 / 0 / 0 | 1.41 / 2.82 ms |

CPU readback baseline: 1080p 1.48 ms, 2160p 7.60 ms per frame (median). Sender registry clean after exit (asserted).
First run used cleared frames (GPU colour compression made 4K copy 0.035 ms); switched to incompressible noise and re-measured (table above).

## Untested (nothing installed)
OBS Studio is installed without the Spout2 plugin -> OBS receive untested. Resolume/TouchDesigner/vMix/Spout demo receivers not
installed. Clean-room layout vs real receivers unverified (hence: product vendors SpoutDX). Only NVIDIA measured; hybrid-GPU laptops,
Chromium offscreen frame latency untested.

## Decisions (Codex decision, safest option)
- Product vendors SpoutDX (BSD-2, verify tag licence) instead of the clean-room code.
- Helper process `mm-frame-share` (not a Node addon in main, never the audio service) -> new process = architecture gate, so the build
  task waits in planning/queue-gated (platform rule: gated tasks wait there until the manager approves).
- Off by default, refused for protected projects/media and Private Browsing, stopped on lock; sender names without project names.
- Audio v1: receiver captures Mirage's application audio (OBS Application Audio Capture + Sync offset); no virtual audio driver; NDI stays licence-gated.
- Recommended slot: 1.7.0 Live Studio core (with virtual camera), after 3590j2 picture-output window.

## Follow-ups
- `planning/queue-gated/3514pb-FEATURE-share-picture-spout.md` — needs the manager's gate for the helper process (new process architecture), then runs in 1.7.0.

Checks not run: full `npm test`/`npm run build`/typecheck not needed (no src/, test/ or package change; prototype is planning-only).
No MAP regeneration (no source/contract change).
Dirty paths on entry not mine (left uncommitted): planning/CURRENT-RULES.md, planning/CODEX-TASK-C.md, planning/CODEX-LOG-C.md, planning/MANAGER-DECISIONS/*, planning/adr/ADR-001*, planning/app/* scripts and shots, deleted planning/ALERT-A-stray-thumbRefreshBus.md.
