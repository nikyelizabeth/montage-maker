# Task

Status: queued
Model: haiku
Id: L-help-demo-voice-mix
Release: 1.8.11b
Lane: A
Size: small
Owns: docs/help/; docs/journeys/; i18n catalogues; demo/onboarding fixtures; test/ help/demo checks
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; help coverage/link/demo tests; pseudo-locale check; applicable journey harness
Depends: L-export-presets-mix; L-rtl-studios; L-maintenance
Output: commit SHA(s) + planning/reports/L-help-demo-voice-mix.md

## Goal
PQ-3/PQ-4/PQ-7 for part B: extend 5251 with voice/dubbing consent, language mixes, interface direction (RTL) pages, locale formats, offline F1/context/search, what's-new, and the multilingual demo gaining a voice + mix variant (licence-clean, opened as a copy). Tutorials extend J3 voice delivery without claiming future publishing/QC.

## Numbered checkpoints
1. Audit (shared).
2. Help and demo. Done when: the novice fixture journey now also assigns a voice take, builds a language mix, exports and reopens; help/search works offline in a protected profile; real screenshots (incl. one RTL) and current limits documented; every newly possible stage has a tutorial; no purchased translation/assets.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding).
