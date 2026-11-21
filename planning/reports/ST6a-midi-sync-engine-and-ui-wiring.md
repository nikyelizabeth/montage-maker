# ST6a MIDI sync engine and UI wiring (session 2026-11-21)
Agent: Claude
Result: partial

## Done this session
- cp4c `35a8bab62`: MIDI Clock follower now drives the transport. New pure `src/shared/music/clockChase.ts` (MidiClockChase): running clock starts/locates the transport via the project tempo map, re-locates above 50 ms error (300 ms settle), Stop stops only a transport the clock was driving. Wired in `src/main/timecodeSyncIpc.ts` (`chaseClock`, same `deps.apply` path as the timecode chase; MTC/LTC source wins).
- cp4d `4d0732e2c`: `docs/help/music/controllers.md` sync section now describes the real settings; offline help regenerated; DAW-FEATURE-MATRIX row C updated.

## Tests (real output)
- `typecheck`: ok.
- `test/clockChase.test.ts`: 4 pass, 0 fail.
- `timecodeSyncSettings`/`midiSyncPump` tests: 14 pass, 0 fail. `offlineHelp`/`help`: 9 pass, 0 fail.
- Not run: full npm test, build, native tests (no native change this session), in-app harness.

## Codex decision
External clock tempo does NOT change the project tempo (safest, no project-format change); position is mapped through the project tempo map. Documented in help.

## Not done
- Harness screenshot of the Timecode sync section; help COVERAGE regen.
- Drift-over-a-simulated-hour and loopback end-to-end tests (task item 5).
- Real-hardware check; native "zero allocations in sync callback" RT test.
- Optional: follow external tempo (needs an owner/manager decision on touching the project tempo).

Status left `ready`; STATE in planning/CODEX-TASK.md is the handover.
