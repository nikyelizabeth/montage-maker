# 3715c1b1aa-FIX-hw-insert-tooltip-side-warn-contrast

Agent: claude-opus
Result: done

Journey status: unchanged (hardware-insert editor polish only).
Shared-mode tooltip opens above its icon and no longer covers the rate warning (gated PASS in Mirage/Light/HC/Gray/Pink at 1366x768 100 %, Mirage/Light/HC at 150 %); new `--state-warning-text` token brings warn text to >= 4.5:1 (Light 5.23, Gray 4.61). typecheck, build, npm test 6521 pass / 0 fail (re-run), qa:ui smoke PASS.

Full report: planning/reports/3715c1b1aa-FIX-hw-insert-tooltip-side-warn-contrast.md
