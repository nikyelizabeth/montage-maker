# FIX-DAW-E4a-review: plugin slot settings UI, fix round

Agent: claude-opus
Result: done

Journey: Music Studio songs with missing, other-version, unreadable or damaged plugin slots open and play as before. Slot panels (Relink / Save preset / Load preset) now open inside their slot, scroll into view and take focus at 1366x768; damaged / newer slots are warn notices with a heading; the mixer insert chips show a missing or unreadable plugin (⚠, tooltip "Missing plugin: <name>. Audio passes through.") and other-version settings (amber dot). No journey stage regressed.

Evidence: hw.ps1 check planning/app/checks/uireview-daw-e4a.mjs `40/40 as expected` (was 27/28); new test/pluginSlotPanels.test.tsx + chip status test, focused tests 42/42; full npm test 4019 / 4016 pass / 0 fail / 3 skipped (a first run exited 1 with the failing name truncated; two reruns clean); typecheck ok; build ok; MAP current.

Follow-up: planning/queue/3540a1b-UIREVIEW-DAW-E4a-fix.md (Opus re-review, review-loop cap).

Full report: planning/reports/FIX-DAW-E4a-review.md
