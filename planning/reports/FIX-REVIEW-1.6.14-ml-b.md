# FIX-REVIEW-1.6.14-ml-b — note repeat test-hook gate (L3) + automation follow with different deltas (M3)
Agent: claude-opus
Result: done

## What and why
| Item | Fix | Files |
|---|---|---|
| L3 | `flags:get` now also returns `testHooks: testHooksOn(process.env, app.isPackaged)` (one read-only value in the existing handler; no new channel, no extra power — main still gates every hook itself). Preload type gains optional `testHooks?: boolean`. `store/noteRepeat.ts` installs `window.__mmNoteRepeat` only after `flags()` reports `testHooks === true` (`installNoteRepeatTestGlobal`). Absent in normal and packaged runs. | `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/src/store/noteRepeat.ts` |
| M3 | Same-track follow moves are now grouped per CURVE. One delta: unchanged (`planFollowSameTrackMove`). Several deltas on one curve: new `planFollowSameTrackMultiDelta` plans every move against the curve as the earlier commands leave it: (1) a point under two moved clips keeps the first delta, two points landing on one position keep the first (the other is removed); (2) unmoved points on a destination are removed; (3) moves are ordered so each destination is free; a cycle (points trading places) is broken by remove + re-add after the others moved (never empties the curve, so the lane is never deleted). | `src/shared/music/automationFollow.ts` |

No native change, no protocol bump, no new project field. Automation allow-list: no command id added.

## Tests (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, no errors).
- `node --import ./test/ts-hooks.mjs --test test/noteRepeat.test.ts`: tests 11, pass 11, fail 0 (new: "L3: the __mmNoteRepeat harness global installs only when main reports test hooks on").
- `node --import ./test/ts-hooks.mjs --test test/automationFollow.test.ts`: tests 12, pass 12, fail 0 (new: 3 M3 tests — different deltas onto each other's points, a swap cycle, two points on one destination + unmoved collision).
- `npm run build`: ok.
- Harness `planning/hw.ps1 check planning/app/checks/r14x-note-repeat.mjs` (MM_TEST_HOOKS=1): `"settings": { "enabled": true, "rate": "1/16", "swing": 25, ... }`, pads 16, panel/rate true — the gated global is installed and sets settings.
- Full `npm test` (once, before this commit): tests 5941, pass 5931, fail 0, skipped 10, exit 0.

## UI self-review
No UI change (harness global + planner only); the r14x check shots are unchanged in content.

## Decisions
- Used the existing `flags:get` reply instead of a new IPC channel (smallest surface; the task allowed "one handler/value").
- Only curves with >1 delta use the new planner, so the reviewed single-delta path is byte-for-byte unchanged.

## Follow-ups
- Other ungated harness globals (`__mmSamplePencil`, `__mmEditIndex`, …) can use the same `flags().testHooks` gate; not in this task's Owns. Left as a note, no task (low risk: renderer-only, no extra IPC power).

## Manager: delete
- none
