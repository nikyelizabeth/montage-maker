# Task

Status: queued
Model: sonnet
Id: L-audio-mix
Release: 1.8.11b
Lane: A
Size: small
Owns: src/shared/ mix variation overrides; src/main/ mix/render adapters; src/renderer/src/ mixer assignment; test/ mix goldens; docs/help/video/language-mixes.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; native RT audio protocol
Tests: npm run typecheck; existing mix/offline parity tests; native tests via planning/hw.ps1 if affected
Depends: L-voice-adapter
Output: commit SHA(s) + planning/reports/L-audio-mix.md

## Goal
Per-language dialogue/voice and mix overrides reuse tracks/buses/DME, automation, channel layouts, loudness targets and timebase. Shared music/effects and the original mix are preserved. No new RT/protocol architecture. Journey: J4 delivery, J3.

## Numbered checkpoints
1. Audit (shared).
2. Language mixes. Done when: two language mixes differ only in their explicit overrides; audio null/diff, LUFS/true-peak and picture-sync measurements meet a written tolerance; a frozen export stays stable while another variation is edited; video-only never starts the audio service.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding). Real-time audio thread never waits on disk/IPC/locks.
