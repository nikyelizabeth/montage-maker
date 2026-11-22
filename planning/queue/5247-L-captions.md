# Task

Status: queued
Model: haiku
Id: L-captions
Release: 1.8.11
Lane: A
Size: small
Owns: src/shared/ caption/variation commands; src/renderer/src/ caption editor; src/main/ caption import/export; test/ caption fixtures; docs/help/video/localized-captions.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; existing caption/SRT/VTT tests; test/textSchedule.test.ts; export harness
Depends: L-version-ui; 1.8.3 Captions/text-based editing complete
Output: commit SHA(s) + planning/reports/L-captions.md

## Goal
Attach per-language caption tracks to existing timed-text/source identities. Reuse SRT/VTT validation, translation preview/approval and styles. Preserve original transcript and timing; no automatic paid translation or upload. Journey: J4 stage 6, J2 stage 3, J7 caption editing.

## Numbered checkpoints
1. Audit (shared).
2. Caption tracks. Done when: localized SRT/VTT import, cue/source-trim edit, undo/save/reopen/export round-trip with exact text/language and a declared timing tolerance; deleted/reordered source cues mark alignment unresolved; mixed-script rendering agrees with preview.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding).
