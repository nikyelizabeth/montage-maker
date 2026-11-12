# Task

Status: queued
Model: sonnet
Id: 3511y9a-FIX-QA-1.6.10
Release: 1.6.10
Lane: A
Size: medium
Depends: QA-1.6.10
Owns: src/main/browser.ts, src/renderer/src/components/BrowserView.tsx, test/ui/baselines (only deliberate rows), planning/reports/
Must-not-touch: stable 1.2.0, scripts/health baseline (do not run --update to hide a regression)

## Goal
Clear the blockers found by QA-1.6.10 (planning/reports/QA-1.6.10.md), then queue QA-1.6.10b.

## Checkpoints
1. `npm run health:check` passes: extract helpers from `browser.ts::act` (206 -> <=206) and `BrowserView` (65 -> <=65) without behaviour change. Done when: health:check prints no FAIL; `node --import ./test/ts-hooks.mjs --test` on the Browser tests passes.
2. Browser real-OS-click driver check `pageOk` passes (page pill). Done when: that driver check passes in `npm run qa:ui` (run only that page/check).
3. Triage profile-{mirage,light,hc}-1920x1080@100/150 and music-{light@100,mirage@150} visual diffs: real regression => fix; stale baseline => refresh only those rows with stated cause, then `node planning/app/restore-baselines.mjs` for the rest. Done when: pr matrix has no high failures.
4. Queue QA-1.6.10b (re-run, plus qa-engineer/senior-engineer review) before prep.

## Manager decisions
- Health baseline is not updated to hide the regression.
- Plugin tasks (3530a/b/c, 3540a, 3550a, 3520c) still queued: manager decides whether they precede re-QA or the gate scope is cut.
