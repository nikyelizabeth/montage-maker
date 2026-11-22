# Task

Status: queued
Model: haiku
Id: post-help-i18n
Release: 1.8.9
Lane: A
Size: medium
Owns: docs/help/, docs/help/COVERAGE.md, src/shared/i18nCatalogue.ts, offline help generation, planning/reports/
Must-not-touch: stable checkout/data, runner scripts; no product behaviour change
Tests: npm run typecheck; help/offlineHelp/i18n tests; npm test
Depends: post-debt
Output: validated SHA(s), planning/reports/post-help-i18n.md

## Goal
PQ-3/PQ-4 + HD-1/2: audit help and i18n coverage across all 1.8.9 workflows; complete the J4 sound-mix/delivery tutorial (and J1/J3 audio stages affected) using the demo fixtures. Each feature already shipped its own page.

## Checkpoints
1. COVERAGE audit: every new command/panel has page, F1 context help, i18n keys. Done when gaps listed and filled.
2. Tutorial: cue -> ADR/Foley -> spotting -> conform -> sheets -> DME delivery -> spectral cleanup, with real screenshots. Done when each step was actually run in the harness (paths quoted) and says nothing untrue.
3. Pseudo-locale run has no overflow/clipping on new screens. Done when quoted.

Acceptance: planning/replan/POST-1.8.9-COMMON.md (binding). Commit: `1.8.9 audio post: post-help-i18n ... (Claude)`.
