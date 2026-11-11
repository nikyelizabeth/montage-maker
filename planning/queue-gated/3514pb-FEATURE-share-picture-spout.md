# Task

Status: queued
Model: opus
Agents: claude-opus
Lane: A
Id: FEATURE-share-picture-spout
Release: 1.7.0
Size: large
Depends: PROTO-live-frame-sharing-spout (3514p, done); FEATURE-picture-output-window (3590j2); manager gate: new native helper process `mm-frame-share` (LIVE-FRAME-SHARING.md §4.2)
Owns: native/frame-share/ (new helper, vendored SpoutDX), scripts (build of the helper), src/main (frameShare module: spawn, handle duplication, offscreen paint bridge), src/shared (sink caps + command ids), src/preload/ipc allowlist, src/renderer (toggle + status chip only), tests, docs/help, docs/DEPENDENCIES.md + docs/legal SBOM/notices rows for SpoutDX, planning/reports, planning/app/checks
Must-not-touch: native/audio-service (no GPU work in the RT process), export pipeline, project format beyond an additive per-session flag, protected-media rules, stable checkout

Gated: waits in planning/queue-gated until the manager approves the helper-process architecture (CURRENT-RULES §2/§9: new process).

# Goal
Ship "Share picture with other apps (Spout)" for program and preview on Windows, behind a feature flag, per
`planning/design/LIVE-FRAME-SHARING.md` (measured: <0.1 ms GPU per 4K60 frame, ~1.5 ms median latency, 0 dropped frames).

## Manager decisions (already made in 3514p)
- Vendor SpoutDX (BSD-2; verify the exact tag's LICENSE first, record in DEPENDENCIES/SBOM/notices); do not ship the clean-room prototype code.
- Frame source v1 = offscreen BrowserWindow with `webPreferences.offscreen.useSharedTexture: true` rendering the 3590j2 program page; main duplicates the NT handle into the helper per frame, releases the texture after the helper's ack.
- Helper process, not a Node addon in main, never the audio service.
- SDR BGRA8 only in v1; size = program resolution.
- Off by default, explicit per-session action, status chip while sharing; refused for protected projects/media and Private Browsing; lock/profile switch/quit stop all senders; sender names `Montage Mirage - Program` / `Montage Mirage - Preview` (no project names).
- Audio v1 = receiver captures Mirage's application audio (help page explains OBS Application Audio Capture + Sync offset); no virtual audio driver.
- Install nothing on the test PC; real-receiver tests that cannot run are reported as untested.

## Checkpoints
1. Gate brief + senior-engineer review (sonnet) of the helper protocol (pipe messages, handle duplication, crash/restart, lock stop). Done when: review verdict recorded in the report and accepted findings listed.
2. `native/frame-share` helper with vendored SpoutDX; builds with CMake/MSVC via an npm script. Done when: a node test starts the helper, feeds it NT-handle textures from a test producer and a SpoutDX receiver in the test reads intact stamped frames (0 gaps at 1080p60 for 5 s).
3. Main `frameShare` module: offscreen program window, paint -> duplicate -> ack -> release; refuse protected/private; stop on lock/switch/quit. Done when: unit tests for the refusal + stop rules pass and an app-harness check shows a receiver in the test getting frames from the real program page.
4. Command `share.picture.toggle` in the registry (Ctrl K), Tools entry, status chip (shared components/tokens, all themes). Done when: harness screenshots in every theme + UI inventory line; UIREVIEW task queued.
5. Help page (Share picture, OBS how-to, audio sync) + licence rows. Done when: help page with real screenshots exists; `npm run typecheck`, full `npm test`, `npm run build` pass; report lists tested vs untested receivers.

Commit rule: one commit per checkpoint, subject ends with `(<Agent>)`, STATE updated before each commit.
