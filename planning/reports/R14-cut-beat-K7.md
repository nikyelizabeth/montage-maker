# R14-cut-beat-K7
Agent: claude
Result: partial

## What
Core of K7 cut-to-beat. `src/shared/montage/cutToBeat.ts`: `beatGrid` (every 1/2/4 beats or bar), `parseSeconds`, `cutToBeat` (moves each cut between neighbouring clips of a lane toward the grid with strength 0..1 and a tolerance, via `rollTrim`, so lane length, source handles, locked lanes behave as a manual roll). Op `trim.cutToBeat` in `src/shared/oplayer/defs.ts` (one undo step; beats passed as comma-separated seconds). Depends R14-beats was done (beat overlay, `beatSnap.ts`).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/cutToBeat.test.ts test/trim.test.ts`: tests 20, pass 20, fail 0.
- `test/oplayer.test.ts test/opsSchema.test.ts test/assistantOps.test.ts`: tests 11, pass 11, fail 0.
- `npm run typecheck`: clean.
- Full `npm test` / build NOT run (not the last commit of the task).

## K7 checklist (preserved lines)
| K7 line | Status |
|---|---|
| Analyse beats/tempo in a worker, store, ticks on music row, snap to beats | done earlier (R14-beats, R14-beats-overlay-import) |
| "Fit to beat" every Nth beat 1,2,4,bar | core done (op + pure); no UI yet |
| strength/tolerance | done (pure + op) |
| one undo step | op is one project op; UI undo harness check pending |
| align scene changes and/or clip changes | clip changes done; scene boundaries NOT done |
| in guided creation | NOT done |
| click tracks 60/120/128 within +-1 frame | grid maths tested at 120 bpm only; real-detector 60/128 pending |
| commit `Music: beat detection and cut to the beat`, release note in prep | pending |
| preview/export parity | pending (checkpoint 2 of the task) |

## Not done / follow-up
queue/0200a5b-R14-cut-beat-K7-ui.md (UI control, scene boundaries, guided creation, parity, click-track detector tests, help/COVERAGE/shots, lawyer packet line). Deviation: the task's Status is set to done because the remainder is queued as a follow-up per CURRENT-RULES.
