## STATE (updated 2026-11-19 by claude-opus)
Last commit: 756e2b576 NATIVE-builtin-fx-delay-reverb-chorus: stale re-promotion closed, already done 2026-11-13 (c6d74c9db); STATE and Status done (claude-opus)
Done: stale re-promotion closed. NATIVE-builtin-fx-saturation-utility was finished 2026-11-13 in 97079069c (ancestor of HEAD, verified with git merge-base --is-ancestor): saturation (type 10: soft/tape/tube/hard, drive, tilt, output, auto gain, 1x/2x/4x own half-band oversampling, PDC 0/43/50) + utility (type 11: gain, balance, width = stereoWidth.ts maths, polarity, mono, swap, DC filter), 5 presets; mm-dsp-test ALL PASSED (drive-0 residual 4x -130.1 dBFS, 4x alias -63.7 dBc, 112/112 TS width vectors exact, offline==RT, no alloc), test:native 119/0, npm test 4485 pass/1 flake (securityVault, passes alone), build ok, CPU sat 4x 1.16 % utility 0.035 % @48k/128. Later extended by 771e9c1bb (8x cascade). Report planning/reports/NATIVE-builtin-fx-saturation-utility.md (Agent: claude-opus, Result: done).
Next action: none; runner picks the next queue file. Manager: delete any stale queue copy of this task so it is not re-promoted again.
Failing: none (no code changed; no tests run for this closure)
Files in progress (uncommitted): none of mine. Pre-existing dirty paths (CODEX-LOG.md, planning/app/checks/*, planning/app/shots/*, deleted ALERT-A-stray-renderer-music-folder.md, etc.) left uncommitted.

# Task

Status: done
Output: already done (97079069c)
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
