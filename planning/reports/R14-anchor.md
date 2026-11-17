# R14-anchor report
Agent: Claude
Result: partial

## What
- cp1 (earlier commit 6b57a86e0): `setTempo` retimes `anchor:'musical'` music clips and leaves `absolute` ones; one undo step; invalid tempo refused. `test/tempoAnchorRetime.test.ts`.
- cp2: `docs/help/music-video/anchors.md` rewritten to describe the shipped behaviour only; `docs/help/COVERAGE.md` row updated to partial.

## Not done (why partial)
There is no command or UI to switch an existing clip between Musical and Absolute (no `setClipAnchor` op in src/shared/music/model.ts). So no harness shots and no journey tutorial were produced; the help page says so. Faking them would be a mock.

## Tests (real output)
- `npm run typecheck`: clean.
- `test/checkRegistry.test.ts`, `test/help.test.ts`, `test/tempoAnchorRetime.test.ts`: 10 pass, 0 fail.
- Full `npm test`, run 3 times: 5813 tests, 5802 pass, 1 fail each time, plus 10 skipped.
  - Run 1: `checkRegistry` untagged `ux-mixer-plugin-manager2.mjs` (lane B file, since tagged; passes now).
  - Runs 2 and 3: `timecodeSyncSettings` "MTC source enables the MIDI sync queue on the chosen input"; that file alone passes 10/10 in isolation (load-dependent flake, unrelated to this change).
- `npm run build` not run (no UI/build change; docs only).

## Follow-up (for manager)
Combined task: add a `setClipAnchor` music command (lock refusal, label, undo), an Inspector Clip control using shared components, harness shots in all themes, tutorial step for J1-5, and update the help page.

Manager: delete: none.
