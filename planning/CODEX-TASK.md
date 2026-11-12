## STATE (updated 2026-11-12T13:10 by claude-opus)
Last commit: (this commit) 1.6.11 plugins: FIX-DAW-E6c-review
Done: 1, 2, 3, 4, 5
Next action: none (task done; no second UIREVIEW round per review-loop cap)
Failing: none
Files in progress (uncommitted): none of this task's files (pre-existing dirty planning/*, package-lock.json, shots left uncommitted)

# Task

Status: done
Output: see `git log -1` (FIX-DAW-E6c-review commit)
Model: opus
Agents: claude-opus
Id: FIX-DAW-E6c-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-E6c
Owns: src/renderer (performance panel: components/music/PerformancePanel.tsx, styles.css .perf-*), test/, docs/help, planning/app/checks/daw-e6c-performance.mjs, planning/reports
Must-not-touch: native/, src/main, stable 1.2.0 checkout and data, planning/reports/fidelity/SIGNOFF.md, any qa:ui baseline

## Goal
Fix the medium differences from planning/reports/UIREVIEW-DAW-E6c.md in the Tools > Performanceâ€¦ panel, plus the cheap lows. No board exists; reference = docs/spec/ux-guidelines.md, MixerV2.png figure language, sibling Plugins dialogs. Review-loop cap: there is NO second UI review round; anything not fixed goes to queue-hold with a reason in the report.

## Checkpoints
1. Stable dialog width (medium #1): the dialog must not change width when figures change ("1 %" vs "<1 %", "! 95 %" badge, larger xrun counts). Give the panel a fixed/min width from Dialog L (or fixed-width figure slots in the summary). Done when: a harness step reads the dialog's bounding width at two different figure states (or twice across updates) and asserts equal width; Read two shots and compare dialog edges.
2. Visible "Sort by" label (medium #2): show the caption "Sort by" before the segmented control (same muted xs style as "Height" in the track header), keep the "i" beside it; aria name unchanged. Done when: shot shows "Sort by" in all 7 themes and the row still fits at 1366x768; perfPanel jsdom test asserts the visible label.
3. Worst-case layout (medium #3): add a harness state with â‰¥ 16 rows (tracks/plugins) and â‰¥ 4 dropout log entries (seed via the renderer perf store/test hook in the check, no product fake), shoot at 1366x768 at 100 % and 150 % (or 125 % if 150 % is unavailable). Adjust the budgets (e.g. table + log share one scroll body, or smaller max-heights) so summary, cores, sort row, at least the first table rows, the Dropouts header and Close stay visible without a hidden fold; no nested scroll trap for keyboard users. Done when: harness asserts Close and the Dropouts header are within the viewport and the table/log scroll containers are keyboard-reachable; Read the shots.
4. Cheap lows (do if small, else note in the report): core bars use a neutral/ok tone below the busy threshold (#4); one rounding rule for idle ("<1 %" unless exactly 0 work, documented) (#5); a small visible "Load per core" caption matching "DROPOUTS" (#6).
5. Re-shoot all 7 themes at 1366x768 (`npm run harness:perf`, via planning/hw.ps1 check if required) + the worst-case shots; Read each new shot; write the difference table (element | reference | app | fixed / left-with-reason) in planning/reports/FIX-DAW-E6c-review.md. Update docs/help/music/performance.md text/images if they change. CSS change => full npm test before the last commit (manager rule 2026-11-10). Status: done.

## Platform fit
Reuses: Dialog L, SegmentedControl, ProgressBar, Badge, InfoTip, Button, design tokens. Registers: nothing new. Specialised: Music Studio performance panel only. Tests: test/perfPanel.test.tsx (jsdom) + harness:perf. New shared pattern: no (if SegmentedControl needs a visible-label option, add it to the shared component, not a one-off).

## Manager decisions (claude-opus reviewer, 2026-11-12)
- Panel stays Advanced tier (Tools menu + Ctrl K); no explanation text outside the "i".
- Not in scope: monospace figure font (#7), per-theme row weight (#8), disabled-Clear contrast evidence (#9) â€” lows, leave unless trivially touched.
- Dropout entries/overload badge stay jsdom-tested; the harness seed in cp3 is for layout only.

## Tests
`npm run typecheck` + test/perfPanel.test.tsx + touched tests; full npm test + build before the last commit (CSS change).
