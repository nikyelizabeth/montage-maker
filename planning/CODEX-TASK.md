## STATE (updated 2026-11-19 by claude)
Last commit: f05997335 1.6.11 PQ5: macOS FFmpeg build script + mac configure flags (VideoToolbox/AudioToolbox), docs, test; Mac CI run needs owner (Claude)
Done: cp1 (mac-build.sh + flags test), cp2 (docs/MACOS-BETA.md) - already done 2026-11-12; stale re-promotion closed
Next action: none; cp3-5 need owner (MAC_CI_ENABLED=true + macOS runner minutes), tracked by 3592c-PQ5-macos-first-ci-run (waiting twice)
Failing: none (linuxPackaging 12/12 pass re-run 2026-11-19)
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: PQ5-macos-ffmpeg-and-first-ci-run
Release: 1.6.11
Lane: A
Size: medium
Depends: PQ5-macos-unsigned-publish
Owns: scripts/ffmpeg/, .github/workflows/release-platforms.yml, docs/MACOS-BETA.md, docs/CODEC-LICENSING.md, test/linuxPackaging.test.ts
Must-not-touch: planning/watch-tasks.ps1, planning/release-auto.ps1, src/main/security*

## Goal
Remainder of PQ5-macos-unsigned-publish (config, entitlements, updater notice, workflow job, docs landed in its commit).

## Checkpoints
1. Self-built macOS FFmpeg/ffprobe (same pinned source as Windows/Linux, version string contains `montage-mirage`) via a `scripts/ffmpeg/mac-build.sh` modelled on `linux-build.sh`; done when a unit test over the configure flags passes (VideoToolbox/AudioToolbox allowed, Windows-only flags absent) and docs/CODEC-LICENSING.md lists the macOS build.
2. Corresponding-source archive for the mac build is covered by the existing release source archive; done when documented in docs/MACOS-BETA.md.
3. First run of the `macos` job (needs owner: repository variable MAC_CI_ENABLED=true and macOS runner minutes). Done when the dry run artifacts (dmg+zip arm64/x64) exist; otherwise log "needs owner" and stop.
4. Verify Keychain-backed safeStorage on macOS (3552 check) from that run; done when `safeStorageProblem` returns null in the job log.
5. Verify the mm-audio-service CoreAudio build compiles (CMake `if(APPLE)` block is unverified).

## Manager decisions
- Unsigned until the owner buys the Apple Developer Program; signing turns on from secrets without code changes.
- Unsigned builds are notice-only for updates (installKind 'mac-unsigned').
- macOS plugin hosting (VST3/AU) is out of scope.
