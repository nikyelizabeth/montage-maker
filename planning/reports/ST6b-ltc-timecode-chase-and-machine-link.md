# ST6b-ltc-timecode-chase-and-machine-link — report
Agent: claude-opus
Result: partial (engine, service, chase and main pump done and tested; app wiring + UI + help + MTC leader + 1 h drift in follow-up `planning/queue/3587cb-ST6c-timecode-sync-app-wiring-and-ui.md`)

Journey status: no user-visible change. No passing journey stage touched (sync is not wired into the app yet; the only change on the device callback is a `ltc.process` call that returns at once while reader and leader are off, which is the default).

## What and why
Owner 2026-11-09: timecode sync with other machines. Built bottom-up so each layer is tested before the next uses it.
- **cp1 `9b55141a`** — `native/audio-service/src/Ltc.h`: SMPTE 12M LTC pack/unpack (BCD, user bits, drop flag, polarity bit 27/59), drop-frame maths, encoder with an exact rational phase accumulator (sample-accurate edges, sub-sample transition), decoder (Schmitt edge detector with envelope-relative threshold, adaptive bit period, forward + reverse sync-word detection, dropout reset). `test/ltc_test.cpp` → `mm-ltc-test`.
- **cp2 `f714aced`** — `LtcPort.h` on the device callback: reader (any input channel) queues frames with host time of bit 0; leader writes LTC for the playhead + start offset on one output channel while playing, silent when stopped, relocates on jumps; loopback self-test. Settings cross threads through a seqlock of atomics; frames through the existing bounded MPSC queue. Requests `ltcSet`/`ltcPull` (protocol 22) in Main.cpp and `src/shared/ltcProtocol.ts` (validators + `parseLtcState`).
- **cp3 `64918011`** — `src/shared/music/timecodeChase.ts`: pure chase engine (least-squares fit of the last 16 observations, lock after N frames, freewheel window then stop, jump threshold, varispeed ratio vs jump, project start offset, per-source offset ms, reverse scrub, park before start, midnight unwrap, drift ppm).
- **cp4 `6520404d`** — `src/main/timecodeSyncPump.ts` (Electron-free, deps injected): ltcSet only on change, ltcPull → chase on the service host clock, transport report extrapolated to now, steps to `apply`. MTC through a new optional `MidiSyncPump.onMtc` hook (keeps one consumer of the MIDI sync queue).
- **cp5 (this commit)** — `docs/spec/timecode-sync.md`: parts, behaviour, two-computer machine link (cabling, settings, offset calibration, lock time), clock reference (word clock / genlock), tested vs not tested, why a single-interface loopback cannot measure drift.

Touched modules: native/audio-service (Ltc.h, LtcPort.h, Main.cpp request parse/dispatch + one callback line + sample-rate set, CMakeLists, scripts/build-native.mjs binary list), src/shared (ltcProtocol.ts, audioProtocol.ts wiring, music/timecodeChase.ts), src/main (timecodeSyncPump.ts, midiSyncPump.ts hook). docs/MAP.md regenerated each commit.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/ltcNative.test.ts` → tests 1, pass 1, fail 0. Native diagnostics:
  `LTC frame pack/unpack: 1780 cases pass` / `LTC rates: 18 rate/sample-rate runs pass (sub-sample position within 1 sample)` / `LTC varispeed: 0.9x and 1.1x pass at 23.976, 29.97DF, 30` / `LTC reverse: 25, 29.97DF, 30 pass` / `LTC level: -46 dBFS, 0 dBFS, inverted, +10% noise pass` / `LTC dropout: 0.5 s gap, no false frames, relock 0.5 frames after signal returns` / `LTC RT: 2 s encode+decode, 58 frames, allocations=0` / `LtcPort: 3 s leader+loopback callbacks, 88 frames decoded, allocations=0` / `LTC all pass`.
- `test/native/ltcService.test.ts` (real service, manual null clock) → tests 1, pass 1, fail 0 (leader silent when stopped; 1 s play at 25 fps from 01:00:00:00 decoded consecutively with user bits; stop; 10 bad requests rejected by both TS and native validators).
- `test/native/audioServiceV2.test.ts` → tests 26, pass 26, fail 0 (incl. "native validators agree with src/shared/audioProtocol.ts").
- `test/timecodeChase.test.ts` → tests 9, pass 9, fail 0 (first run of the resolve test failed twice: a real bug — locate step reported the source speed in jump mode, fixed; then my test arithmetic, 2000 ppm × 60 s = 3 frames < threshold 4, fixed by using threshold 2).
- `test/timecodeSyncPump.test.ts` → tests 2, pass 2, fail 0. `test/midiSyncPump.test.ts test/midiSync.test.ts` → tests 14, pass 14, fail 0.
- `npm run typecheck` clean after every checkpoint; `npm run build:native` built (twice, incl. mm-ltc-test.exe).
- Not run: full `npm test`, `npm run test:native`, `npm run build` (only before a task's last commit; the task continues in 3587cb). No harness/UI check (no UI change).

## Codex decisions
- Depends 3587b: the MIDI clock/MTC core (midiSync.ts, MidiSyncPump) is on develop; ST6a's UI remainder is held. LTC does not need it, so the task proceeded; MTC chase uses the existing decoder.
- Native engine has no varispeed: the chase outputs a speed ratio, but the music transport resolves by jump only; varispeed is for the video player. Recorded in the spec and the follow-up (no fake audio varispeed).
- Leader overwrites its output channel (LTC must not be mixed with programme audio).
- Requests added at protocol 22 without a version bump (same as ST6a did at 6): an older service answers "needs protocol"/unknown type, which the pump treats as unavailable.
- 1 h drift: a single-interface or in-service loopback shares one clock (drift 0 by construction), so it was not run as if it meant something; the two-clock measurement is checkpoint 6 of 3587cb (QUIET, owner hardware). The chase's drift estimate is verified against simulated 100 ppm and 2000 ppm sources.
- Not a help page yet: nothing is user-visible; help ships with the UI in 3587cb.

## Follow-ups
- `planning/queue/3587cb-ST6c-timecode-sync-app-wiring-and-ui.md` (settings + registration, transport/video follow, MTC leader out, Sync UI all themes, help + tutorial, 1 h two-clock drift, full test/build) and `planning/queue/3587cb1-UIREVIEW-ST6c.md`.
- Original task text saved to planning/roadmap/tasks/ST6b-ltc-timecode-chase-and-machine-link-original.md.

## Deviations
None from the task's intent; scope split as the task allows ("Split into checkpoints/follow-up files").
