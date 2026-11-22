# Task

Status: queued
Model: haiku
Id: IMM-help-i18n-demo
Release: 1.8.8
Slice: shared
Lane: A
Size: small
Owns: docs/help/ (immersive pages, tutorial, index), docs/help/COVERAGE.md, src/shared/offlineHelpPages.generated.ts (regenerated via its script), locale files for touched strings, demo project fixture under docs/ or resources/demo
Must-not-touch: stable checkout/data, runner scripts, engine/UI behaviour
Tests: npm run typecheck; help coverage/link tests; i18n pseudo-locale test; npm test; npm run build
Depends: IMM-object-ui, IMM-binaural-ui, IMM-ADM-export, IMM-calibration-ui
Output: validated SHA(s), planning/reports/IMM-help-i18n-demo.md

## Goal
Consolidate: HD-3/4 offline contextual help for every new control, a short "Immersive mixing" tutorial (object -> monitor -> binaural -> ADM export) that matches the real UI, PQ-3/PQ-4 strings (plurals, locale formats, logical CSS, pseudo-locale), and PQ-7 demo project with a small object scene (generated, licence-clean).

## Checkpoints
1. COVERAGE.md has a row per new feature; link checker passes. Done when output quoted.
2. Tutorial steps are verified in the real app harness (1-2 checks), screenshots inspected. Done when the report lists each step with its screenshot path.
3. Demo project opens, plays, saves, reopens with identical hash of the project data. Done when the test passes.

Acceptance: planning/replan/IMM-1.8.8-COMMON.md (binding). Commit: `1.8.8 help: IMM-help-i18n-demo ... (Claude)`.
