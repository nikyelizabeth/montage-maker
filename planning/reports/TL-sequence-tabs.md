# TL-sequence-tabs

Agent: claude
Result: partial (core shipped; save/reopen, export-target harness and per-sequence playhead/zoom moved to follow-up TL-sequence-tabs-b, queue/1700a12b)

## What and why
Sequence tab strip + keyboard/Ctrl K navigation over the existing `sequence.*` ops. Design A' (senior-engineer reviewed, checkpoint 1 below): saved project format unchanged; the active sequence is renderer-only state and edits run on a view of that sequence, with patches rewritten to canonical space so undo/redo stay valid across switches.

## Commits (develop)
72372a95c STATE + report; 9a297cd60 ProjectState.canonical; bcc18440c activeSequence + view-space edit/undo; ab30b5430 per-sequence selection; da980bc44 tab strip + commands; plus this session's commit (harness, test fixtures, automation hold, MAP).

## This session
- Harness `planning/app/checks/tl-sequence-tabs.mjs` (1280x800), real output:
  PASS single-sequence-no-strip {"n":0}; PASS strip-appears-with-two; PASS switch-selects-second; PASS edit-then-back-to-main; PASS undo-returns-to-edited-sequence; PASS arrow-key-moves; `tl-sequence-tabs ok`.
  Screenshots: planning/app/shots/tl-sequence-tabs-1280x800.png, tl-sequence-tabs-main-1280x800.png (not visually reviewed against a board: there is none for this strip).
- Full `npm test` first run had 4 failures, all fallout of the new commands/component; fixed:
  - `src/shared/automation/commandMeta.ts`: HELD_ID now holds `timeline.(next|prev|new)Sequence` (not exposed to automation until a manager review; docs/automation/exposed-commands.json untouched).
  - `test/fixtures/shortcut-snapshot.json`: three new rows (no shortcut, no menu).
  - `test/fixtures/ui-feature-inventory.json`: regenerated with `npm run ui:inventory` (the file was already dirty on entry; the regenerated output includes that earlier drift).
  - `scripts/qa-ui/control-allowlist.json`: SequenceTabs.tsx 2 raw controls; also SpeedRampEditor.tsx 3 (a pre-existing miss from TL-retime-ui commit a767c8f56, not this task).
- Final: `npm test` ℹ tests 6994 / pass 6982 / fail 0; `npm run typecheck` clean; `npm run docs:map` regenerated docs/MAP.md.
- `npm run build` ran green before the harness.

## Acceptance status
- Two sequences, switch, undo: done (harness). Keyboard alternative: arrow keys on tabs + Ctrl K next/prev/new: done.
- Old single-sequence projects: no strip, unchanged (harness PASS, store tests).
- NOT done: save/close/reopen harness, export-each-sequence harness, per-sequence playhead/zoom, Quick/Standard/Pro screenshots → follow-up TL-sequence-tabs-b.

## Deviations / decisions
- Commands held from automation by default (safest).
- HANDOFF/CHECKLIST not edited: they track Phase D stages, this task is outside them.

## Not done
See follow-up above. Manager: delete none.
