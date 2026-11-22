# Task

Status: queued
Model: sonnet
Id: L-export-presets
Release: 1.8.11
Lane: A
Size: small
Owns: src/shared/ variation export presets/plans; src/main/ render jobs; src/renderer/src/ export selector; test/ export fixtures; docs/help/video/language-delivery.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; existing render/privateRender/preset tests; actual fixture export comparison
Depends: L-change-tracking
Output: commit SHA(s) + planning/reports/L-export-presets.md

## Goal
Part A scope: persist per-language presets through the current preset system, resolving the correct titles/graphics/captions (audio mix arrives in 5277zd). Freeze the selected revision per job and show a truthful stale/conflict warning. Keep codec defaults and the existing protected output path. Journey: J3 delivery.

## Numbered checkpoints
1. Audit (shared).
2. Export. Done when: actual en/fr/ar frame, caption-stream and metadata inspection matches the selected snapshot; cancel/retry/reopen retain the job language with no output/source overwrite; lock/generation rejection, encrypted intermediates/output and preview/export parity pass.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding). Export defaults unchanged. Sonnet: touches export/protected output.
