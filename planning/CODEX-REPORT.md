# FIX-UX-shared-curve-editor-b-review
Agent: claude-opus
Result: done
Journey status: Music Studio automation editing unchanged and still passing (harness 24/24); no regression (full suite 0 fail).
Summary: Fixed the two medium review items in the Music Studio automation lanes: points at the value limits and at time 0 now show whole diamonds with their full hit area (7 px value inset; time-0 glyph nudged inside the lane without changing time mapping), and lane gestures no longer leave a browser text selection (user-select none + mousedown preventDefault). Added the lane tooltip "Double-click to add a point" and units in point tooltips (dB, L/C/R %). New 1366x768 shot and selected-point evidence; studio/hardware skins confirmed to apply (lane surfaces are genuinely shared, only slight background differences).
Full report: planning/reports/FIX-UX-shared-curve-editor-b-review.md
Tests: typecheck clean; targeted 33/33; npm test 4068 tests, 4065 pass, 0 fail; build ok; harness ux-curve-lane 24/24.
Follow-up: planning/queue/3554eb1b-UIREVIEW-UX-shared-curve-editor-b-fix.md (re-review; loop cap → leftovers to queue-hold).
Commits: see git log (FIX-UX-shared-curve-editor-b-review).
Deviations: none. test/j2kProbe.scratch.test.ts (untracked, not mine) left uncommitted.
