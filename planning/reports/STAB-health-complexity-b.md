# STAB-health-complexity-b
Agent: Claude
Result: partial (renderBatch deferred to STAB-health-complexity-c, queue/1600a24)

## What
Behaviour-preserving splits of high-complexity functions (no baseline edits).
- `JobsPanel.tsx::JobRow` 93 -> split into `JobDetails`, `JobActions`, `JobControlButtons`, `JobOutputButtons` (commit 8a7a458e1). Its first split made JobActions 64 (new high entry, health:check failed); split again until health:check passed. JobRow left the high list: 51 -> 50.
- `SplitView.tsx::SplitView` 117 -> extracted `SplitEmpty`, `SplitEqualBody`, `SplitEveryBody`, `SplitTransport` (commit bd20dd40a). SplitView is still >= 40 (high count unchanged at 50 after the second commit; it only dropped from 117), more blocks remain (follow-up).
- `render.ts::renderBatch` (75): not changed. It is a ~1000-line function of closures sharing mutable state; the health metric counts nested functions separately, so moving closures would not lower renderBatch's own number, and the real direct branches are spread across the body. Doing this safely needs its own session with the export parity tests.

## Evidence
- `npm run typecheck`: clean after each change.
- `npm run health:check`: "50 high-complexity functions (baseline 56) ... Health check OK: no new serious regression".
- Full `npm test`: tests 6952, pass 6940, fail 0, skipped 12.
- No JobsPanel/SplitView unit tests exist; no in-app check run (markup and handlers moved verbatim, props only).

## Notes
- Moved JSX bodies keep their old indentation in JobControlButtons/JobOutputButtons (no formatter run, to keep the diff reviewable).
- Duplication 0.93% vs baseline 0.77% is reported by health:check but not a failure.

## Follow-up
planning/queue/1600a24-STAB-health-complexity-c.md
