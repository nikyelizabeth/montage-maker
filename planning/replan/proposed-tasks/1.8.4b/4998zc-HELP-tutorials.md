# Task

Status: queued
Model: haiku
Agents: claude
Id: HELP-tutorials-3D
Release: 1.8.4b
Lane: A
Size: small
Depends: UIREVIEW-3D-inspector-ui; UIREVIEW-NODE-ui; UIREVIEW-EXPR-ui
Owns: docs/help/ (3D, node view, expressions pages), docs/help/COVERAGE (entries), i18n strings for the new pages, planning/reports/HELP-tutorials-3D.md
Must-not-touch: product code, stable checkout/data
Tests: help/coverage tests (`node --import ./test/ts-hooks.mjs --test test/<help coverage file>.test.ts`); typecheck
Output: commit sha, screenshot paths

## Goal
Truthful help pages and tutorials (HD-1/2) for the newly possible journey stages: first 3D layer + camera move, import a glTF model and light it, 3D text, the node view of the same comp, expression basics (wiggle/loop/link, safety limits), supported/unsupported import formats (FBX deferred, compressed glTF status), CPU fallback and performance expectations. Real harness screenshots (desktop test-window mode) copied with `npm run help:shot`.

## Numbered checkpoints
1. Pages. Done when each page matches the shipped behaviour (checked against the app) and COVERAGE entries exist.
2. Screenshots. Done when real harness shots (not mockups) are in docs/help/*/images and referenced.
3. Tests. Done when the help/coverage tests pass with output quoted.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: HELP-tutorials-3D ... (Claude)"; update STATE before commit/stop.
