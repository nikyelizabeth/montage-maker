# Task

Status: queued
Model: sonnet
Id: PQ5-linux-safestorage-guard

## Goal
Security prerequisite for shipping Linux (planning/roadmap/ADDENDUM-PLATFORM-QUALITY-2026-11-05.txt, PQ-5 SECURITY). On every platform, check safeStorage before sealing anything: if encryption is unavailable or (Linux) safeStorage.getSelectedStorageBackend() returns "basic_text", refuse to create/unlock protected profiles, store passwords (src/main/passwords.ts) or AI API keys (src/main/ai/cloud.ts, platform.sealText), and show a clear message (install/enable a keyring such as GNOME Keyring/KWallet). Existing data is never deleted or rewritten weakly. Central check in the sealer set up in src/main/index.ts.
Tests: mocked backends (gnome_libsecret, kwallet*, basic_text, unavailable) on all code paths; no plaintext written in the refused cases (scan temp data dir).
Commit rule: when done, commit on develop ("1.6.10 platform: <Id> ...", Codex adds "(Codex)") after the relevant tests pass. Never leave finished work uncommitted. Never edit planning/watch-tasks.ps1 or planning/release-auto.ps1. Never buy anything; anything that costs money is logged "needs owner".
