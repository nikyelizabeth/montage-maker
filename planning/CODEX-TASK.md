# Task

## STATE (updated 2026-11-12 by Claude)
Last commit: see git log (PQ5-macos-unsigned-publish)
Done: items 1-5 (config, entitlements, updater notice, macos CI job, download text); remainder queued as 3592b
Next action: none in this task; 3592b covers mac FFmpeg build, first Mac CI run, Keychain check
Failing: none
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: PQ5-macos-unsigned-publish

## Goal
Ship macOS from 1.6.10 as an UNSIGNED beta (planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt, PQ-5).
1. electron-builder mac targets: dmg + zip, arm64 and x64 (or universal); hardened runtime + entitlements files prepared (audio input, camera for later Live Studio) but signing/notarization disabled unless CSC_LINK/APPLE_ID secrets exist (then they turn on with no code change).
2. Build mm-audio-service on macOS (JUCE CoreAudio), packaged in the app bundle; microphone permission prompt string (NSMicrophoneUsageDescription).
3. No Squirrel auto-update while unsigned: check the GitHub release feed and show "new version available" with a download link; switch to real auto-update automatically when the build is signed.
4. Add the macOS job to .github/workflows/release-platforms.yml (from 3553). If macOS runner minutes are not free for this repo, keep the job disabled behind a repository variable and log "needs owner: macOS CI minutes" in the report.
5. Download text: "macOS (unsigned beta)" with the steps to open an unsigned app (System Settings > Privacy & Security > Open Anyway).
6. Keychain-backed safeStorage verified (3552 check passes on macOS).
Owner purchase to list in the report and planning/roadmap (never buy): Apple Developer Program for signing + notarization.
Commit rule: when done, commit on develop ("1.6.10 platform: <Id> ...", Codex adds "(Codex)") after the relevant tests pass. Never leave finished work uncommitted. Never edit planning/watch-tasks.ps1 or planning/release-auto.ps1. Never buy anything; anything that costs money is logged "needs owner".

## Manager 2026-11-10 15:10: held until lane B batch merges (touches the updater like 3495w).
