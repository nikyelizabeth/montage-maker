# Task

Status: proposed
Model: sonnet
Id: CE-match-frame
Release: 1.6.17
Lane: A
Size: small
Depends: CE-monitors
Owns: src/shared/montage (matchFrame.ts new), src/renderer/src/store, src/shared/commands.ts, test/, docs/help
Must-not-touch: native/
Tests: npm run typecheck; test/matchFrame.test.ts (new); full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
Match frame (F): load the source of the clip under the playhead into the source monitor at the same source frame. Reverse match frame (Shift+R): from the source monitor, move the timeline playhead to the frame where that source frame is used (next use if several; Ctrl K lists all uses).

## Checkpoints
1. Pure function: source time of a timeline time (speed, reverse, freeze, in-offset, hold) and the inverse; frame-exact. Done when tests cover speed 0.25/4, reverse, freeze, hold, multiple uses, no use (message).
2. Commands + shortcuts + help; one in-app check. Done when both directions land on the same frame in a fixture.
