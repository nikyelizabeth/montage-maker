# Task

Status: queued
Model: sonnet
Id: PQ5-macos-first-ci-run
Release: 1.6.11
Lane: A
Size: small
Depends: PQ5-macos-ffmpeg-and-first-ci-run
Owns: scripts/ffmpeg/mac-build.sh, .github/workflows/release-platforms.yml, docs/MACOS-BETA.md, native/audio-service/CMakeLists.txt
Must-not-touch: planning/watch-tasks.ps1, planning/release-auto.ps1, src/main/security*

## Goal
Remainder of PQ5-macos-ffmpeg-and-first-ci-run: everything that needs a real Mac runner.

## Checkpoints
1. Needs owner: repository variable MAC_CI_ENABLED=true and macOS runner minutes. Done when the `macos` job dry run produces dmg+zip arm64/x64 artifacts (fix mac-build.sh problems the first run exposes); if the variable is not set, log "needs owner" and stop.
2. Keychain safeStorage check (3552) from that run; done when `safeStorageProblem` returns null in the job log.
3. mm-audio-service CoreAudio build compiles (CMake `if(APPLE)` block); done when the job log shows the target built.

## Manager decisions
- Unsigned until the owner buys the Apple Developer Program. mac-build.sh and its flags (VideoToolbox/AudioToolbox on, NVIDIA/Windows off) are unit-tested only; unverified on a Mac.
- Do not wait in a loop: if MAC_CI_ENABLED is unset, report `waiting` once.
