# STAB-capture-residue
Agent: Claude
Result: done

## Residue checklist (REVIEW-1.6.23 + UIREVIEW-CAP-*)
| Item | State on entry | Evidence |
|---|---|---|
| M1 schedule fire with no editor/indicator | Already fixed by 13a058018 (FIX-REVIEW-1.6.23-capture-guard): `onFire` in `src/main/captureIpc.ts` refuses unless an acknowledged editor window exists (`capture:schedule-ack`/`-unack`, preload `scheduleAck`), shows `SCHEDULE_NEEDS_EDITOR_NOTICE`, and a first-chunk watchdog stops a take that never attaches (`SCHEDULE_NO_DATA_NOTICE`). | `test/capture-schedule-guard.test.ts` |
| M2 single preload `capture` bridge | Already pinned by the same commit: test "preload exposes exactly one capture bridge". | same file |
| Theme evidence beyond Mirage | Already present: `planning/app/checks/cap-schedule-fire.mjs` covers mirage / light / high-contrast at 100% and 150%; shots `planning/app/shots/cap-schedule-fired-{mirage,light,hc}[-150]-1366x768.png` exist. | files present |

No source change was needed. Nothing was edited apart from this report, STATE and the log.

## Checks (real output)
- `node --import ./test/ts-hooks.mjs --test test/capture-schedule-guard.test.ts test/capture-schedule.test.ts test/capture-record-ipc.test.ts`: tests 23, pass 23, fail 0.
- `npm run typecheck`: clean (tsc --noEmit, no errors).
- Harness check not re-run: no code changed since the existing shots, and no OWNER-PRESENT hardware session was needed.

## Not done
None. No follow-up queue file required.
