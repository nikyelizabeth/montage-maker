# Task

Status: queued
Model: sonnet
Id: G-cinematic-roundtrip
Release: 1.8.11f
Lane: A
Size: medium
Owns: src/main/interchange/ (cinematic marker/shot id extensions to otio/edl); src/shared/ shot id model; src/renderer/src/ shot list panel; test/ roundtrip tests; docs/help/audio/cinematic-roundtrip.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; OTIO/EDL import behaviour for existing files
Tests: npm run typecheck; new test/cinematicRoundtrip*.test.ts; existing otio/edl tests; npm test + build before last commit
Depends: QA-1.8.11e done; OTIO/EDL interchange (1.8.2) present, else `waiting`
Output: commit SHA(s) + planning/reports/G-cinematic-roundtrip.md

## Goal
Cutscene audio round-trip: shot ids, timecode and frame-accurate markers in and out of Mirage via OTIO/EDL (engine or editor cut -> Mirage audio work -> updated audio stems back with the same shot ids). Rational frame rates, drop-frame handled; retime/re-cut changes are reported, never silently re-conformed. Addendum row: Later cinematic/cutscene round-trip.

## Numbered checkpoints
1. Audit (shared).
2. Round trip. Done when: 24, 23.976, 29.97 DF, 30, 60 fixtures export/import with markers within zero frames; unknown OTIO metadata preserved; shot id collision and missing shot cases are reported; frozen export unaffected.
3. Panel + command. Done when: shot list with jump-to-shot, Ctrl K entry, all themes once.
4. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).
