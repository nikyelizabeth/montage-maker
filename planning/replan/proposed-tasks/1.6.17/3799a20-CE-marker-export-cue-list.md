# Task

Status: proposed
Model: haiku
Id: CE-marker-export
Release: 1.6.17
Lane: A
Size: small
Depends: CE-subclips-ranges
Owns: src/shared/montage/markers.ts, src/renderer/src/components/MarkersPanel.tsx, test/, docs/help
Must-not-touch: native/
Tests: npm run typecheck; test/markers.test.ts; full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
Owner 2026-11-12 20:14: marker export for cue lists and client notes. markersCsv and markersText already exist (audit result); add only what is missing: timecode columns (HH:MM:SS:FF with the project fps, drop-frame aware), range end/duration, colour name, notes, "client notes" text layout, copy to clipboard, and filter by colour.

## Checkpoints
1. Audit markersCsv/markersText output vs the list above; record the missing columns. Done when the diff is minimal.
2. Add columns/format options + tests (quoting, UTF-8, Excel-safe CSV, formula injection guard for cells starting with = + - @). Done when tests quoted and help page updated.
