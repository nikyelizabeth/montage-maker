# Task

Status: queued
Model: haiku
Id: L-change-tracking-voice-mix
Release: 1.8.11b
Lane: A
Size: small
Owns: src/shared/ variation dependency/conflict logic (extension of L-change-tracking); src/renderer/src/ conflict view; test/ revision fixtures; docs/help/video/language-updates.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; pure impact/conflict tests; stale-review harness
Depends: L-audio-mix; L-change-tracking (5248)
Output: commit SHA(s) + planning/reports/L-change-tracking-voice-mix.md

## Goal
Extension only (no second implementation): feed voice/dubbing and per-language mix revisions into the existing impact/conflict graph so a picture/audio/script edit lists which voice takes and mixes are stale. Same rules: inherited propagation vs override vs conflict vs reviewed revision; no silent overwrite.

## Numbered checkpoints
1. Audit (shared).
2. Extend. Done when: the 5248 matrix passes with voice and mix items added; picture retime and dialogue conform mark only affected languages stale; review at revision N cannot clear N+1; undo/reopen exact; no-op leaves all clean.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding).
