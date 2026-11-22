# Task

Status: queued
Model: sonnet
Id: L-export-presets-mix
Release: 1.8.11b
Lane: A
Size: small
Owns: src/shared/ variation export presets/plans (extension of L-export-presets); src/main/ render jobs; src/renderer/src/ export selector; test/ export fixtures; docs/help/video/language-delivery.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; existing render/privateRender/preset tests; actual fixture export comparison
Depends: L-change-tracking-voice-mix
Output: commit SHA(s) + planning/reports/L-export-presets-mix.md

## Goal
Extension only: per-language export presets now also resolve the language voice/dub track and per-language mix, with loudness target per preset. Frozen revision per job, truthful stale warning, codec defaults and protected output path unchanged. Journey: J3 delivery.

## Numbered checkpoints
1. Audit (shared).
2. Export. Done when: actual en/fr/ar export inspection matches the snapshot for video, caption stream, audio streams (language tags, LUFS/true-peak) and metadata; cancel/retry/reopen keep job language; lock/generation rejection, encrypted intermediates/output and preview/export parity pass.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding).
