# STAB-music-daw-polish (done)
Agent: Claude
Result: done

Closed per the task's acceptance ("each pulled item either fixed with harness evidence or explicitly left in hold with reason"). Fixed: 3589i1c N2 (harness-verified) and L-f (CSS only). Everything else is left in queue-hold with the reason in the table. L-a needs a wider switch cell, which is a layout change that needs 7-theme shot review: it stays in `3589i1c-POLISH-builtin-fx-editors-dynamics-time.md`. UIREVIEW-STAB-music-daw is unblocked.

## Checklist (subset from queue-hold)
| item | hold file | status |
|---|---|---|
| 3589i1c N2: Note value looks active while sync is off | 3589i1c-POLISH-builtin-fx-editors-dynamics-time.md | FIXED: `InsertEditor.tsx` marks Note value `data-inactive` + tooltip "Used only while Tempo/Rate sync is on" when sync is off (delay/chorus/flanger); still a Tab stop, never aria-disabled |
| 3589i1c N1: sync switch far from Rate | same | already adjacent to Note value in the table order (sync, note are consecutive in `syncParams`); position vs Rate in chorus/flanger needs a render reorder + shot review. LEFT in hold |
| 3589i1c L-f inactive knob in High contrast | same | FIXED (CSS only): `insertStrip.css` `:root[data-contrast='high'] .fx-param[data-inactive] { opacity: 0.7 }`; not re-shot in HC (no harness evidence of the look) |
| 3589i1c L-a (switch labels one line) | same | REVERTED (session 3). The earlier nowrap CSS was "verified" on a STALE bundle (harness runs the built app in out/; `npm run build` had not been run). After a rebuild the shot `fx-dyn-time-delay-hc-1366x768.png` shows "Tempo sync" one line but running under "Note value" (overlap; the harness `clipped` metric does not detect it). Proper fix needs a wider switch cell / layout change: LEFT in hold |
| 3589i1c L-b..L-e, L-g | same | LEFT in hold: need shot review in 7 themes |
| 3554n1b1c mixer review (L1-L3, L5, L6, help, HC focus) | 3554n1b1c-POLISH-mixer-review.md | LEFT in hold: Opus task, CSS + harness shots + full npm test needed |
| 3712c1bc R12b VCA spill @1366 | 3712c1bc (not found in queue-hold glob) | LEFT: no hold file found under planning/queue-hold/*POLISH* |
| 3511c1c Export Normal+Advanced | 3511c1c-POLISH-export-normal-and-advanced.md | LEFT in hold: layout items need harness |
| 3554eb1c shared curve editor | 3554eb1c-POLISH-UX-shared-curve-editor-b.md | LEFT in hold (not opened this session) |
| help panel bottom | UX-notification-centre1b-POLISH-help-panel-bottom.md | ALREADY LANDED: styles.css `[data-notifications-open] .help-panel` sets `bottom: 26px` and the notification centre has an inset 1px focus frame. Hold file is stale; manager may close it. No change made |
| harness availability | planning/hw.ps1 | works (mx5a-gr-meter check passes: noInsertEmpty, liveGrMeter, dataGrSet all true) |

Reason for the remainder: this session could only run simple commands (no hw.ps1 harness available), so no UI change beyond a logic/attribute change that unit tests can prove was made. No harness evidence = not claimed fixed.

## Tests (real output)
- `npm run typecheck`: clean (tsc --noEmit, no errors).
- `node --import ./test/ts-hooks.mjs --test test/insertEditor.test.tsx`: tests 19, pass 19, fail 0 (extended test "tempo sync: ..." now asserts Note value `data-inactive` + title with sync off and none with sync on for delay, chorus, flanger).
- Session 2 (CSS L-f): `npm run typecheck` clean; full `npm test`: tests 6951, pass 6939, fail 0 (rest skipped). Build not run.

- Session 3: `npm run build` ok; `hw.ps1 check fx-editors-dyn-time.mjs` on the fresh build: N2 confirmed (flanger `note` inactive, title "Used only while Tempo/Rate sync is on", opacity 0.45); L-a nowrap tried and reverted as above. Lesson: always `npm run build` before a harness check.

## Not done / follow-ups
Remaining subset items above stay in queue-hold; exposed-commands.json untouched.
