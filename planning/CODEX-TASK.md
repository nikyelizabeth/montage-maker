Status: done
Model: sonnet
Id: QA-1.6.9g
Release: 1.6.9
Lane: A
Size: medium
Depends: QA-1.6.9f
Owns: planning/reports, planning/CODEX-LOG.md, planning/CODEX-TASK.md, docs/FLAKY.md
Must-not-touch: product source, native source, security policy, test/ui/baselines
Tests: qa:ui (pr, wait in-session), health:check, typecheck

## Checkpoints
1. Before starting, confirm lane B and lane C are idle (planning/AGENT-LOCK-B, AGENT-LOCK-C absent or stale) and no stray electron.exe is running; if they are busy, log it and still run. Re-run `npm run qa:ui` (pr matrix, background + wait-qa-ui.mjs). Done when the report shows all 731 checks with 0 blocking, or the blocking rows are listed verbatim.
2. If the browser real-clicks row fails with pageOk/accountOk/allBmOk false while the launch is fine, run it alone (it needs MM_TEST_WINDOW_MODE=foreground MM_SHOT_SIZE=1366x768 MM_SHOT_THEME=mirage), diagnose, and record the flake in docs/FLAKY.md. Done when the cause is named.
3. Other QA-1.6.9f results (typecheck, npm test 3972/0, native 95/0, build, drills, audit, bench, health OK) were green at 8626e5f1; re-run only if product source changed since. If qa:ui is clean, write `Result: done` in planning/reports/QA-1.6.9.md so PREP-1.6.9 can proceed.

## Manager decisions
Same as QA-1.6.9e/f; nightly matrix is tracked, not a gate. Medium 1366x768 music/combined diffs (0.36-0.45%) vary between runs and are not blocking.
