# DAW-E8b report (partial)
Agent: claude
Result: partial

## Done
- cp1 (48c75a2e): `src/shared/midiControlStore.ts` loads/saves the mapping table through injected storage; app file `midi-control` registered in `src/main/storage.ts` (so it is encrypted/swept like other profile files and never part of a project). Corrupt, oversized or failing reads give an empty map plus a notice; invalid saves write nothing. `test/midiControlStore.test.ts`: 7 pass / 0 fail (includes a check that the project type file has no mapping field).
- cp2: `src/main/midiControlIpc.ts` `MidiControlPump` reads selected inputs through the existing `midiInputCapture`/`midiInputLease`/`midiInputAck` commands, dispatches via `midiControlAction`, acks every lease, idles while the map is empty or a recording take is active, releases captures then. No native change. `test/midiControlPump.test.ts`: 6 pass / 0 fail. `npm run typecheck` ok.

## Not done (STATE has the handover)
- Pump is not yet wired into `src/main/index.ts` (timer, input selection, recording-active signal, lock/quit release).
- cp3 renderer dispatch, cp4 learn dialog (+ screenshot), cp5 help page, cp6 deferral note.

## Decisions
- Pump is Electron-free with injected deps so it is unit-testable; recording take has priority over the pump on the shared input leases (safest: never steal a lease from recording).

## Follow-ups
None queued; task stays `Status: ready` and continues from STATE.
