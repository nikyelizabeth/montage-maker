# Task

Status: queued
Model: sonnet
Id: G-batch-export
Release: 1.8.11c
Lane: A
Size: medium
Owns: src/main/ game export batch planner/job adapter (new files); src/shared/ game export presets; src/renderer/src/ game export dialog section; test/ batch export tests; docs/help/audio/game-export.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; export defaults; FFmpeg build
Tests: npm run typecheck; new test/gameBatchExport*.test.ts; existing export/stem tests; npm test + build before last commit
Depends: G-audit-contract
Output: commit SHA(s) + planning/reports/G-batch-export.md

## Goal
Batch game-ready export: pick assets/regions/stems, an engine-neutral preset (folder layout, naming template, sample rate, bit depth, mono/stereo, loop metadata, loudness target from loudnessPresets) and render all through the existing jobs/export pipeline, using planStemVariants for formats. Writes the manifest next to the files. Addendum row: G1 batch game-ready exports.

## Numbered checkpoints
1. Audit (shared).
2. Planner + render. Done when: a 20-asset batch renders to the preset layout; naming template collisions are refused before rendering; existing files are never overwritten without confirmation; WAV `smpl` loop chunk re-read by ffprobe and an independent parser matches the stored loop points; cancel mid-batch leaves no partial files; protected-project export requires the explicit export confirmation and leaves no plaintext temp.
3. Dialog + command. Done when: export dialog section (Primary: preset + folder, Advanced: naming/rate/loop) uses shared components, is registered in Ctrl K, works in all themes; Quick/Standard/Pro never change output.
4. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).
