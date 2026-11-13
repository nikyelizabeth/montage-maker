# Task

Status: queued
Model: haiku
Id: HELP-variations-branches
Release: 1.8.4
Lane: A
Size: small
Depends: BRANCH-UI-compare-merge, VAR-export-presets
Owns: docs/help/ (new pages: variations, branches, vertical-promo tutorial), docs/help/COVERAGE.md, docs/help/images/
Must-not-touch: stable checkout/data, src/ code except help topic registration (src/shared/helpTopics.ts)
Tests: help coverage test(s) present in repo; typecheck
Output: commit sha

## Goal
HD-1/HD-2: help pages "Linked variations", "Project branches", "Export all variations" and the J1 stage 7 tutorial "Make a vertical promo from your montage" using real harness screenshots (desktop test-window mode, copy with `npm run help:shot`). Text states what is real today (manual reframe only; smart reframe/short-form/language versions are later). COVERAGE.md updated; offline; i18n keys per PQ-3.

## Numbered checkpoints
1. Pages. Done when pages exist with screenshots of the actual UI.
2. Tutorial. Done when the tutorial steps were followed in the app by this task (state which fixture) and match the UI.
3. Coverage + commit. Done when COVERAGE test passes.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: after tests pass commit on develop as "1.8.4 Variations: HELP-variations-branches ... (Claude)"; update STATE before commit/stop.
