## STATE (updated 2026-11-12 by claude-opus)
Last commit: (this commit) UIREVIEW-DAW-E6c verdict FAIL
Done: 1, 2, 3
Next action: none (task done; fix task queue/35651a-FIX-DAW-E6c-review.md queued)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-E6c
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-E6c
Owns: planning/reports/UIREVIEW-DAW-E6c.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Tools > Performanceâ€¦ dialog (DAW-E6c): summary (buffer/rate/engine/dropouts), load per core bars, the track/bus/master/plugin table with Sort by (Average/Peak/Latency/Name) and the "i" tip, the dropout log (empty state; entries are covered by test/perfPanel.test.tsx) with Clear.
Target: no concept board exists for this panel. Review against docs/spec/ux-guidelines.md, the sibling dialogs (Tools > Pluginsâ€¦, the Plugins slot dialog) and MixerV2.png for the visual language of figures (planning/designs/concept/MixerV2.png).
Evidence: planning/app/shots/daw-e6c-performance-<theme>-1366x768.png (mirage, studio, hardware, light, gray, pink, hc), help images docs/help/music/images/performance-panel*.png, check script planning/app/checks/daw-e6c-performance.mjs (`npm run harness:perf`, 19/19 at build time). If a needed shot is missing (e.g. a log with entries, 125/150 % scale), take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-e6c-performance.mjs`.

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): priority tier (Advanced: Tools menu + Ctrl K only); units clear (% of an audio block, ms/samples); explanation text only behind the "i"; the 9 core rows at 1366x768 (worker-heavy machines) do not push the table/log off-screen; table keyboard/scroll; every theme readable (all-themes gate); zero serious/critical axe findings (harness: none); plugin names shown only in the editor window.

## Checkpoints
1. Read EVERY app shot yourself (all 7 themes) and the sibling Plugins dialog shots. Check the standing owner rules in planning/CURRENT-RULES.md that apply.
2. Write planning/reports/UIREVIEW-DAW-E6c.md: verdict PASS or FAIL, then a table: element | reference | app | difference | severity. List MISSING items with their stated reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue/35651a-FIX-DAW-E6c-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer (performance panel), test/, docs/help, planning/app/checks/daw-e6c-performance.mjs; Depends: UIREVIEW-DAW-E6c) listing every difference with the done-when (re-shoot + Read both images + compare); review-loop cap: no second review round (lows go to queue-hold). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (from DAW-E6c)
- No board exists; the panel reuses Dialog L, SegmentedControl, ProgressBar, Badge, InfoTip, Button (shared library).
- The dropout log covers only the time the panel is open (no timing cost while closed); documented in help.
