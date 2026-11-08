# UX-combined-lane-names-header
Agent: Claude
Result: partial

## What
- `src/shared/timelineView.ts`: `combinedLabelW` (plain 150 default -> 200 in Combined; any other persisted width wins), `combinedPanelName` (unnamed panels: Main / B-roll / B-roll N; named panels keep their label), `combinedGroupName` (Text -> Titles / Captions).
- Used in TimelineView (label column + group header, only when `linkAxis`), Arrangement header width and CombinedPlayhead offset so all three agree.
- Checkpoint 3: the music header already wraps the name on its own row, then M / S / R on one row (`.arr-head` flex-wrap); no code change. Not verified by a shot.
- Test: `test/timelineView.test.ts` (new name/width mapping test).

## Evidence
- typecheck ok; timelineView.test.ts 11/11 pass; `npm test` 2869 tests, 2868 pass, 0 fail; build ok.
- Commit 7c97153e.

## Not done
- Harness shot at S/M/L heights, recomposed planning/reports/fidelity/combined.png, gate line (checkpoint 4 remainder), tooltips with the real group names, harness read of label width 200 on a fresh profile.
- Limitation: a user who explicitly sets exactly 150 px gets 200 in Combined (cannot be told from the default).

Follow-up: planning/queue/3444c6a-UX-combined-lane-names-shot.md
