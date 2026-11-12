# Task

Status: done
Model: sonnet
Id: QA-1.6.10b
Release: 1.6.10
Lane: A
Size: medium
Depends: 3511y9a-FIX-QA-1.6.10
Owns: planning/reports/, test/ui/baselines (only deliberate rows)
Must-not-touch: stable 1.2.0, scripts/health baseline (do not run --update to hide a regression)

## Goal
Re-run the QA-1.6.10 gate after the 3511y9a fixes (planning/reports/3511y9a-FIX-QA-1.6.10.md) and decide PASS/FAIL. Then, if PASS, tell the manager PREP-1.6.10 may be re-queued.

## Checkpoints
1. `npm run health:check` prints "Health check OK". Done when: output quoted.
2. Full `npm run typecheck`, `npm test`, `npm run build`, `npm run test:native` (native present). Done when: counts quoted.
3. `npm run qa:ui` pr matrix (run in background, wait with `node planning/app/wait-qa-ui.mjs <ISO start>` per CURRENT-RULES). Done when: no high failures. The open triage item is the visual diffs: the 1920x1080@100 shots differ in the Home "Recent projects" / "Today" lists because the shared f1 project shows no "1 gap in coverage" badge, so the Home layout is shorter (region x24-1579 y624-954, same on home/dialog-command-search/settings in mirage/light/hc). Find why f1's coverage badge is missing (fixture state? lazy project analysis? product bug) BEFORE refreshing any baseline; copy shared fixtures to a temp folder, never modify them.
4. `qa-engineer` review of the result (Sonnet) with the output; record findings.
5. Write planning/reports/QA-1.6.10b.md with `Result: done` only with no critical/high open.

## Manager decisions
- Plugin tasks (3530a/b/c, 3540a, 3550a, 3520c) still queued: manager decides whether they precede this re-QA or the gate scope is cut.
- Baselines are not refreshed to hide an unexplained diff.
