# Task

Status: queued
Model: sonnet
Id: IMM-ADM-export
Release: 1.8.8
Slice: C (interchange and calibration)
Lane: A
Size: medium
Owns: src/main/admExport.ts (new), src/shared/music/admMapping.ts, src/main/render* (registration of the new delivery kind only), test/, docs/help/, docs/help/COVERAGE.md, docs/CODEC-LICENSING.md
Must-not-touch: stable checkout/data, runner scripts, existing export defaults, FFmpeg build
Tests: npm run typecheck; test/admExport.test.ts (round trip with admImport); npm test; npm run build; npm run docs:map:check
Depends: IMM-ADM-import
Output: validated SHA(s), planning/reports/IMM-ADM-export.md

## Goal
Export the object/bed mix as ADM BWF (BW64, RF64 when > 4 GB) with axml + chna, BWF bext/iXML metadata retained. Export uses the same render graph/sample clock as playback (offline render == live render for the deterministic fixture). Encrypted/protected projects export only to a user-chosen destination, never leave plaintext scratch.

## Checkpoints
1. Writer + export dialog entry via the existing export setup (Normal + Advanced views of the same request) with preflight (disk, channel count, size). Done when preflight warns before rendering.
2. Round trip tests: export -> import -> identical objects/positions/levels within stated tolerance; RF64 path tested with a synthetic > 4 GB header-only check (no 4 GB file written); cancel leaves no partial file.
3. Help + tutorial (J4 delivery) + in-app check of the export dialog (1 shot, all themes read). Done when outputs quoted; Dolby/IAMF not offered here (deferral rows exist).

Acceptance: planning/replan/IMM-1.8.8-COMMON.md (binding). Commit: `1.8.8 immersive: IMM-ADM-export ... (Claude)`.
