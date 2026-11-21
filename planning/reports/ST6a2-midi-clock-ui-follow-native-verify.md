# ST6a2-midi-clock-ui-follow-native-verify

Agent: Claude
Result: done

## What / why
Finished ST6a after cp3 (MIDI Clock leader sender). Touched modules: `native/audio-service` (test only; validator unchanged), `src/renderer` Sync settings + `store/timecodeSync.ts`, `src/shared/commands.ts`, `store/menuItems.ts`, docs/help.

## Checkpoints
- **cp4 native verify** (commit e2f60a796): `npm run build:native` ok. New test in `test/native/audioServiceV2.test.ts`: F8/FA/FB/FC and F2 lo hi are accepted and sent in order; F9/FD/FE/FF, F3, F2 with bad data bytes, F2 with 1/2 bytes, F8 with an extra byte, note-on are refused. `npm run test:native`: tests 129, pass 127, fail 0, skipped 2.
- **cp5 Sync settings UI** (commit a3131aa01 + this commit): the Send/Follow MIDI Clock rows already existed (ST6a cp4a/b). Added clockSend status/error text in the section footer, Ctrl K `Toggle MIDI Clock leader` (`timecodeSync.toggleClockLeader`, command registry; also added to the App-bound list in `store/menuItems.ts`, without which Ctrl K showed "Not available right now" — found by the harness check), inventory, command map, shortcut snapshot row. Harness `planning/app/checks/st6a2-midi-clock-ui.mjs`: 6/6 pass (Off default, Ctrl K on/off round trip, rows shown, output picker enabled with switch on, settings round-trip). Shot: `planning/app/shots/st6a2-midi-clock-1366x768.png` (read: both clock cards, switches, pickers visible, Mirage theme).
- **cp6 follower**: already implemented and tested in earlier commits (`clockChase` -> same `apply` path as the timecode chase, in `timecodeSyncIpc.ts`; commit ae28b5728). Re-ran: clockChase 4/4 + mapping tests, midiClockLoopback 3/3 (simulated one hour, no tick loss/drift; tempo step; Stop/Continue with SPP), midiClockLeaderPump 5/5, midiClockSettings 1/1: all pass. The project tempo is never rewritten (follower re-locates).
- **cp7 docs**: `docs/help/music/controllers.md` (real behaviour was already there; added Ctrl K toggle, screenshot `images/midi-clock-sync.png`, honest "no hardware test"), DAW-FEATURE-MATRIX row, help COVERAGE regenerated, offline help regenerated, MAP regenerated.

## Checks
- `npm run typecheck`: clean. `npm run build`: ok.
- Full `npm test`: 6613 tests, 6601 pass, 1 fail, 11 skipped; the failure was `shortcutSnapshot` (new command row missing) — fixed, rerun 1/1 pass.
- `docs:map:check` was stale -> regenerated.

## Deviations / not done
- Older `planning/app/checks/st6c-timecode-sync.mjs` asserts `cards === 3` (now 5 cards since the MTC/clock cards were added); it was not run and is stale. Follow-up: update its layout assertion when next touched.
- No real MIDI hardware test (only the system synth output) and no theme sweep of the new rows (one Mirage shot).
- Pre-existing dirty files (FLAKY/HEALTH/journeys/shots, test/monitorDeviceSoak.test.ts) left uncommitted.
