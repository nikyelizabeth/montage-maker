# Task

Status: done
Overlap-ok: yes
Id: FIX-QA-1.6.21-health
Release: 1.6.21
Lane: A
Model: sonnet
Agents: claude,claude-opus,cursor
Size: medium
Depends: QA-1.6.21
Owns: src/renderer/src/preview/engine.ts, src/renderer/src/components/LayersPanel.tsx, src/main/overlays.ts, src/renderer/src/components/colour/ColourMatchEditor.tsx, src/shared (import-cycle fix only), planning/reports/FIX-QA-1.6.21-health.md
Must-not-touch: stable checkout/data; scripts/health baseline (do not run --update to hide regressions); runner/release scripts
Tests: npm run typecheck; npm run health:check (must pass); tests covering the touched files; preview/export parity tests

# Goal
`npm run health:check` failed in QA-1.6.21 with 6 new serious regressions, all introduced by the 1.6.22 LAY-* merges now on develop. Fix them by refactoring, not by updating the baseline.

# Regressions (verbatim from QA)
- NEW dependency cycle across src/shared/* (background, convert, estimate, exportFormats, filter, jobs, library, mediaOrder, montage/*, outputLimits, perf, project, setup, split, startup, timeline, titles, types, windowState, workspaceMode, workspacePreset). Find the new import edge (likely from the LAY-* model/key/mask files) and break it.
- LayersPanel.tsx::LayerInspector#1 complexity 68 -> 71.
- src/main/overlays.ts::layerInput#1 complexity 41 -> 60.
- src/renderer/src/preview/engine.ts::paintShot#1 = 54 (threshold 40).
- src/renderer/src/preview/engine.ts::drawLayers#1 = 48 (threshold 40).
- ColourMatchEditor.tsx::runMatch#1 = 41 (threshold 40).

# Checkpoints
1. Break the new shared dependency cycle. Done when `npm run health:check` reports 11 cycles (baseline 11).
2. Split layerInput, paintShot, drawLayers, runMatch and LayerInspector into smaller helpers with no behaviour change. Done when health:check prints no FAIL lines and the relevant tests pass.
3. Report: planning/reports/FIX-QA-1.6.21-health.md with real output.

# Manager decisions
- Preview and export parity must not change: run the parity tests that cover engine.ts and overlays.ts.
- Re-run QA gate health:check only; the QA-1.6.21 result stays as written.
