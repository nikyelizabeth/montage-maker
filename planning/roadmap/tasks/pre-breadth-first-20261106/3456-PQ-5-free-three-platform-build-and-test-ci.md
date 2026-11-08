# Task

Status: queued
Model: haiku
Id: PQ-5
Release: 1.6.9 DAW MIDI and instruments

## Goal
Free three-platform build and test CI. GitHub Actions Windows/Ubuntu/macOS native+app build, unit/native tests and launch smoke (xvfb Linux); portability changes only. Free minutes only: if private repo allowance cannot be proven, disable paid-capable macOS job and mark needs owner; no secrets echo or purchases. No platform artifact publication until1.6.8 tasks/gates.

Dependencies: existing build scripts. Audit current code/reports first; do not duplicate completed behavior. Planning reference: PLAN-1.6.9, 1.6.6 availability and QA-1.6.6b.

## Authoritative acceptance (copied from approved addenda)
PQ-5 macOS AND LINUX: SHIP SOONER (owner 2026-11-05 22:15 PT: "ship linux mac sooner"; supersedes the earlier Windows-only-until-1.9 wording)
- 1.6.9: GitHub Actions CI (new .github/workflows) builds the app + native audio service and runs unit/native tests on windows-latest, ubuntu-latest and macos-latest; portability fixes. Only free minutes: if the repo is private and macOS minutes would exceed the free allowance, keep Linux on and log macOS CI as "needs owner" (never buy minutes).
- 1.6.10: Linux published with every release from 1.6.10: AppImage (auto-update via electron-updater latest-linux.yml) + .deb, x64 (arm64 if CI allows). Labelled "Linux (beta)" until a real Linux machine/VM in-app run passes the QA journeys; then "Linux". Audio via JUCE ALSA/JACK (PipeWire through its ALSA/JACK layers).
- 1.6.10: macOS published as an UNSIGNED download (universal or arm64 + x64 .dmg/.zip) labelled "macOS (unsigned beta)", with clear instructions for opening an unsigned app; no auto-update on macOS (Squirrel.Mac requires signing) - instead an in-app "new version available" notice with a download link. Hardened-runtime/entitlement config prepared so signing is a config change later.
- Owner purchase (listed now, never bought by Claude/Codex): Apple Developer Program (about US$99/year) for signing + notarization; once the owner provides the certificate as CI secrets, macOS becomes signed, notarized and auto-updating.
- Publishing: release-auto.ps1 keeps publishing Windows; a CI workflow triggered by the published GitHub release builds Linux/macOS and uploads their artifacts + update yml to that same release. If CI is unavailable, Linux may be built via WSL on the owner PC by a script (no edits to watcher/release-auto scripts).
- SECURITY (blocker): on Linux, Electron safeStorage may fall back to the insecure "basic_text" backend when no keyring (libsecret/kwallet) exists. If safeStorage.getSelectedStorageBackend() is basic_text or encryption is unavailable, protected profiles, saved passwords and API keys must be refused with a clear explanation, never stored weakly. macOS uses Keychain. Tests required.
- QA per platform: Windows remains fully gated. Linux/macOS: CI tests + launch smoke (xvfb on Linux) are required for their artifacts; a critical/high data-loss or security bug on a platform blocks that platform's upload (and Windows too if the bug is shared code). Results labelled tested vs unverified.
- 1.6.27: hardware/platform matrix covers all three platforms. 1.9: decision on dropping the "beta" labels; signing status reviewed.


This checkpoint owns the goal's slice of the copied acceptance; all remaining clauses stay tracked in the plan/feature matrix. Do not mark the whole copied paragraph complete based on this slice.

## Checks and in-app evidence
workflow validation; platform smoke; results tested vs unverified; Linux insecure safeStorage task remains before upload. Use deterministic fixtures and real native service where applicable; fake service tests alone do not prove audio. Run relevant typecheck/tests, real save/reopen/play/render when behavior is exposed, and short planning/app/checks harness with screenshots for changed UI. Record device/platform limits explicitly. Security/data-loss failures create fixes before QA and keep the release gate closed.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.
