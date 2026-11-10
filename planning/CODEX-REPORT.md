# CODEX-REPORT: QA-combined-project-end-to-end-journey

Agent: claude-opus
Result: done. Full text: planning/reports/QA-combined-project-end-to-end-journey.md

- Journey status: Music Video reference production, 35/35 checks. Steps: 1 PASS, 2 PARTIAL, 3 PARTIAL, 4 PASS, 5 PASS, 6 PARTIAL, 7 PASS.
  - Measured A/V offset: 0.0 ms.
  - Save/reopen: music and video hashes identical.
  - Recovery: audio-service kill and render cancel both recover with the project unchanged.
- PARTIAL here means a capability that does not exist yet: beat-synchronised video cuts, beat-anchored video events, and the song mixed into the video export (all 1.6.12 Combined).
- No regression to existing journeys: J1 untouched, no product code changed.
- Codex decision: ran despite Depends 3462h. The runner had deadlocked on it for 4 sessions; no sweep or soak was running.
- New: planning/app/checks/combined-e2e-journey.mjs (registered in scripts/journeys.mjs) and docs/benchmarks/combined-reference-production.md.
- Follow-up: planning/queue/3462ib-QA-reference-production-adverse-conditions.md covers missing file, fps change, device disconnect, deadline misses and the unit test.
- Manager: move the stale planning/QUIET to planning/_to_delete/.
