## STATE (updated 2026-11-07 by Claude)
Last commit: see CODEX-LOG.md PQ-9c line
Done: preview-fps rerun with no-throttle flags (still invalid: media clock 0.5 s in 3 s); budgets.json reason updated
Next action: none (task ends Result partial, no follow-ups per task text)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: PQ-9c-open-time-preview-fps-vram
Release: 1.6.7
Lane: A
Model: sonnet
Size: small
Owns: scripts/bench, planning/app/checks, test/, docs/benchmarks/budgets.json
Must-not-touch: native/ sources, release/runner scripts
Tests: npm run bench:budgets; npm run typecheck
Depends: PQ-9b-budget-instrumentation

Remainder of PQ-9b (see planning/reports/PQ-9b-budget-instrumentation.md). Items 2-6 are done. Still unmeasured, all needing a non-throttled harness window (earlier runs of pq9b-preview-fps.mjs gave 15.2 / 5.3 frames/s with stalled clock and 1 s render gaps):
1. Clean project open time (excluding relaunch; the 9.8 s figure included relaunch).
2. Preview fps.
3. VRAM during preview/export.
Try: run via planning/hw.ps1 check with the window shown/focused (backgroundThrottling off in the harness only) and sample after warm-up. Record real numbers in budgets.json; if still inconclusive, keep the stated reason and finish with Result partial, no more follow-ups. Commit `1.6.7 platform: PQ-9c ... (<agent>)`.

## Manager note (2026-11-06 23:00 PT) - not release-blocking
Cause of the bad fps numbers: Chromium throttles the harness window in the background. For benchmark runs only, launch it with `--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows` and `backgroundThrottling: false` under MM_TEST_HOOKS (unpackaged test builds only). Re-run 3x; results must agree within 10%.
This task must NOT hold up 1.6.7: if it is not conclusive after this approach, record the items as unmeasured with the reason in budgets.json, write the report with Result: partial, and set Status: done (the remainder becomes part of 1.6.8). Never mark it blocked.
