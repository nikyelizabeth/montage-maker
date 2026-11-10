# CODEX-REPORT: QA-reference-production-adverse-conditions

Agent: claude-opus
Result: done. Full text: planning/reports/QA-reference-production-adverse-conditions.md
Journey status: Music Video reference production no regression (steps 1-7 unchanged); new steps 8 missing file PASS, 9 25 fps export PASS (A/V 0.0 ms, limit 40 ms), 10 device unplug PARTIAL (null clock has no device), 11 deadline misses 0 / memory measured PARTIAL (engine tracks 0 in Music Video studio). Harness 58/58; npm test 3100 pass 0 fail. Follow-up 3462ic (real device, QUIET mode).

# Previous report: UIREVIEW-FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now

Agent: claude-opus
Result: done. Verdict PASS. Full text: planning/reports/UIREVIEW-FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md
Journey status: unchanged. Tile row readable in all 8 themes; hc-light clearly higher contrast than Light. Low/untested items (Compact/Large/P-chip/focus shots, meter lit shot, settings harness state) held in planning/queue-hold/3462h1d1-FIX-tile-sizes-hc-polish-v5.md for polish v5.

# Previous report: FIX-meter-off-token-test

Agent: Claude
Result: done. Full text: planning/reports/FIX-meter-off-token-test.md
Test-only fix: transportBarClass.test.ts asserts `opacity: var(--meter-off)`; npm test 3095 tests, 3094 pass, 0 fail, 1 skipped.

# Previous report: FIX-UIREVIEW-QA-all-themes-sweep-now

Agent: claude-opus
Result: done. Full text: planning/reports/FIX-UIREVIEW-QA-all-themes-sweep-now.md

Journey status: unchanged (token fix only; no journey stage regressed).

- Item 1 (medium) fixed: media-tile badges use light `--on-scrim` ink on the shared design-system `--scrim`; readable in all 8 themes (shots Read).
- Item 2 (low) deferred: "doubled shared" = length badge and panel chips share the bottom-right anchor (layout, Not done).
- Item 3 (low) fixed: Light idle meter segments 1.22-1.36:1 -> 1.60-2.12:1 (`--meter-off` 0.5 on Light).
- Tests: themeContrast + appearance 31/31, typecheck clean, build ok, qa:ui nightly@1366x768@100 blocking 0.
- Review queued: planning/queue/3462h1b-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md
