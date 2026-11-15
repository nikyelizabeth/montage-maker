## STATE (updated 2026-11-15 by claude-opus)
Last commit: b1ced2abc UIREVIEW-R12b-G4-VCA-macros-fix: waiting loop removed
Done: none (review not started; Depends FIX-R12b-G4-VCA-macros-review not done)
Next action: manager runs queue/3712c1a, then re-queues queue-hold/3712c1bb
Failing: none
Files in progress (uncommitted): none

# Task
Status: blocked
Model: opus
Agents: claude-opus
Id: UIREVIEW-R12b-G4-VCA-macros-fix
Release: 1.6.12
Lane: A
Size: small
Depends: FIX-R12b-G4-VCA-macros-review
Owns: planning/reports/UIREVIEW-R12b-G4-VCA-macros-fix.md
Must-not-touch: stable checkout/data; runner/release scripts; src/**, test/**, any baseline (review only)
Patent: none known
Tests: none (review of committed shots; take a missing shot with planning/app/checks/mixer-vca.mjs in desktop mode only if needed)

# Goal
Independent final UI review (template planning/templates/UIREVIEW-TEMPLATE.md) of the fix 3712c1a for the mixer VCA settings panel, the 1366x768 VCA strip, and the keyboard walk. Read planning/reports/UIREVIEW-R12b-G4-VCA-macros.md (findings #1-#5), planning/reports/FIX-R12b-G4-VCA-macros-review.md, planning/designs/concept/MixerV2.png and the new planning/app/shots/mixer-vca-* shots (all 7 themes, both sizes; open at least mirage, light, hc, pink).

## Checkpoints
1. Difference table + UX table + verdict in the report. Done when each of findings #1-#5 is marked fixed/remaining with the shot that proves it.
2. Review cap (CURRENT-RULES 2026-11-10 04:20): this is the LAST round. Remaining blocking/major defects: one FIX file into planning/queue-hold (not queue) and say so in the report. Minor polish goes to queue-hold too. Done when the report names the file or says PASS.

## Manager decisions
- Same review as the earlier copy of this task, re-queued with the name 3712c1bb so it sorts after the fix 3712c1a. The runner can then run the fix before this review.
- If FIX-R12b-G4-VCA-macros-review is still not done when this runs, stop with Result: waiting naming it. Do not review the old pre-fix shots.
