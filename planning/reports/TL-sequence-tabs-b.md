# TL-sequence-tabs-b

Agent: Claude
Result: done

## What / why
Closes the remaining TL-sequence-tabs acceptance. Per-sequence view state (timeline zoom, scroll, playhead) is kept
in `store/timelineView.ts` (`switchSequenceView`, `forgetSequenceView`, `peekSequenceView`) and driven by a
`project` store subscription: on an active-sequence change it stashes the sequence being left and applies the one
being shown (defaults when never shown); the playhead is restored with `activePreview().seek` after the arrangement
swap. A removed sequence's stash is dropped; opening another project clears all. View state only: the saved project
format is unchanged. Read-only harness hook `window.__mmTimelineView.get()` added (like the other `__mm*` hooks).

## Tests
- `node --import ./test/ts-hooks.mjs --test test/timelineViewSequence.test.ts`: 2 tests, 2 pass.
- `npm run typecheck`: clean.
- Full `npm test`: tests 6996, pass 6984, fail 0, skipped 12.
- `npm run docs:map` regenerated docs/MAP.md (check was stale before).
- Harness `planning/app/checks/tl-sequence-tabs.mjs 1280x800` (via hw.ps1): all PASS, incl. `view-restored-on-switch`
  (main zoom 720 returns after a round trip through seq 2, which starts at the default), `export-target-active`,
  `edit-only-in-seq2` (file on disk: marker only in sequences[0]), `reopen-keeps-both` (2 tabs after reopen, marker only in seq 2).
- Screenshots: planning/app/shots/tl-sequence-tabs-1280x800.png, tl-sequence-tabs-main-1280x800.png, tl-sequence-tabs-reopen-1280x800.png.

## Deviations / not done
- `export-target-active` reads the arrangement from `window.__mmPreview.project` (the same `state.project` view the
  export dialog is given) after opening the real export dialog; `window.api` is a frozen contextBridge object so the
  actual `exportTargets` request could not be intercepted. No encode was run.
- Playhead restore is covered by the stash unit test only, not asserted in the harness.
- Screenshots were taken once at 1280x800 (not repeated per Quick/Standard/Pro; the tab strip is mode-independent).
- seq 2's own zoom round trip is unit-tested; in the harness seq 2 is empty so its zoom cannot differ from fit.
