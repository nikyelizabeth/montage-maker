# Task

Status: queued
Model: sonnet
Id: PQ5-linux-package-publish

## Goal
Ship Linux from 1.6.10 (planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt, PQ-5). Depends on 3552 and the 1.6.7 CI work (if that CI does not exist yet, create .github/workflows first).
1. electron-builder Linux targets: AppImage + deb (x64; arm64 if the runner allows), desktop entry, icons, MIME types for project files; productName/ids unchanged.
2. Build mm-audio-service on Linux (JUCE ALSA + JACK; document PipeWire via its ALSA/JACK layers); package it like Windows and make the packaged-service check platform-aware in a NEW CI check (do not edit release-auto.ps1).
3. Auto-update for AppImage via electron-updater (latest-linux.yml); deb shows an "update available" notice with link.
4. Workflow .github/workflows/release-platforms.yml: on GitHub release "published", build Linux (and macOS from 3592) on free runners, run unit + native tests + xvfb launch smoke, upload artifacts and update yml to THE SAME release. Fail = no upload for that platform, logged.
5. Fallback script planning/../scripts/build-linux-wsl.ps1 (repo scripts/, not planning/) building the AppImage via WSL when CI is unavailable.
6. Release notes/download page text: "Linux (beta)" label; known limitations listed honestly.
Tests: packaging config tests, updater channel tests, CI dry run on a tag in a fork-safe way (workflow_dispatch with upload disabled).
Commit rule: when done, commit on develop ("1.6.10 platform: <Id> ...", Codex adds "(Codex)") after the relevant tests pass. Never leave finished work uncommitted. Never edit planning/watch-tasks.ps1 or planning/release-auto.ps1. Never buy anything; anything that costs money is logged "needs owner".
