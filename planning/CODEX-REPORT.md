# FIX-DAW-E6b-review
Agent: claude-opus
Result: done
Journey status: Music Studio > Tools > Plugins > hosting mode / crash isolation works end to end (harness 17/17); no regression.
Summary: The selected-plugin switch is now captioned "Always run alone" (the user's choice). The automatic isolation reads "Isolated automatically after 1 crash" (Forget kept), and the list note reads "Isolated after a crash", so the switch state never contradicts the note. The "Hosting" dt is centred on the switch label: 0.0 px difference at 100 % and 150 %. Help page wording and images updated. Optional slot-dialog line skipped: after the crash the slot event reports shared:false, so telling a shared-host crash apart would need main/native changes. Tests: typecheck ok, pluginHostingPanel 1/1, full npm test 4113 tests / 4110 pass / 0 fail / 3 skipped, build ok; harness:hosting 17/17; uireview-daw-e6b @150 % 10/10, axe []. Full report: planning/reports/FIX-DAW-E6b-review.md.
