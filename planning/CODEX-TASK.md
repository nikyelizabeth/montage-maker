## STATE (updated 2026-11-13 by claude-opus)
Last commit: (this task's commit) NATIVE-builtin-fx-saturation-utility
Done: 1, 2, 3, 4
Next action: none (task done; editors for both types come with 3499uh)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: NATIVE-builtin-fx-saturation-utility
Release: 1.6.11
Lane: A
Size: medium
Depends: NATIVE-builtin-fx-live-and-export-wiring, ARCH-builtin-fx-format-v2-g4 (and `Approved: yes` in planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md)
Owns: native/audio-service/src/Dsp.h (new types), native/audio-service/CMakeLists.txt (test target only), src/shared/audioInserts.ts (new types, presets), src/shared/music/stereoWidth.ts (read-only reuse as reference maths), assets/music/presets/inserts/, test/, docs/THIRD-PARTY-AUDIO.md
Must-not-touch: native/third_party, strip-level width/polarity (MX5b, queue-gated), renderer UI (3589h)
Tests: typecheck; insert + stereoWidth tests; `npm run test:native` via planning/hw.ps1 test-native (mm_dsp_test); full npm test + build before the last commit

## Goal
Two small everyday tools: saturation (warmth / drive) and a utility insert (gain, pan, width, polarity, mono).

## Checkpoints
1. Saturation: new type `saturation`: mode soft clip / tape / tube (asymmetric) / hard clip, drive 0â€“36 dB, tone (tilt), output gain, auto-gain on/off, oversampling 1x/2x/4x (own polyphase half-band filters; latency reported to PDC). Done when: fixtures show (a) drive 0 dB soft mode is transparent within -100 dBFS residual, (b) a 10 kHz sine at +24 dB drive with 4x oversampling has aliasing products below -60 dBc (FFT in the native test), (c) offline == RT bit-identical.
2. Utility: new type `utility`: gain -inf..+24 dB, pan / balance, width 0â€“200% (mid/side; must match the reference maths in `src/shared/music/stereoWidth.ts` sample-for-sample), polarity L / R, mono (sum), swap L/R, DC filter. Done when: the native output equals the TS reference on the shared fixtures in `test/stereoWidth.test.ts` (exported fixture vectors), and mono + polarity-R on L=R gives silence.
3. Presets: Gentle warmth, Tape glue, Drive guitar, Mono check, Wide 150%. CPU per instance at 64/128/512 frames in the report (budget: saturation 4x <= 2%, utility <= 0.3% of one core at 48 kHz/128).
4. THIRD-PARTY-AUDIO rows (own code). Report planning/reports/NATIVE-builtin-fx-saturation-utility.md, Status: done.

## Rules
RT audio: no allocations in the callback (oversampling buffers sized at prepare). Golden/parity tests never weakened.

## Manager decisions (PLAN-DAW-built-in-effects, claude-opus 2026-11-12)
- The utility insert is independent of the strip-level width field (MX5b is gated on G4 separately); both use the same reference maths so they cannot drift apart.


## Runner 2026-11-12T22:01:18: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.


## Manager 03:58
BUILTIN-FX-FORMAT.md is now Approved: yes (planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md, read the manager notes). Dependencies run in this order: 3499uc EQ -> ud dynamics -> ue delay/reverb/chorus -> uf saturation/utility -> ug automation+presets -> uh editors -> uh1 review -> ui editors 2 -> ui1 review -> uj QA. Proceed.
