## STATE (updated 2026-11-19 by claude-opus)
Last commit: 57d55229e NATIVE-builtin-fx-dynamics-truepeak-sidechain: stale re-promotion closed, already done 2026-11-13 (94eb51d8b); STATE and Status done (claude-opus)
Done: stale re-promotion closed. NATIVE-builtin-fx-delay-reverb-chorus was finished 2026-11-13 in c6d74c9db (ancestor of HEAD, verified with git merge-base --is-ancestor): delay tempo sync + right offset, reverb pre-delay/RT60 decay/early reflections/wet low+high cut, chorus (12) and flanger (13), 8 presets; mm-dsp-test ALL PASSED (1.6.10 delay/reverb golden bit-identical, 250.000/333.333 ms, RT60 0.998/4.003 s), npm test 4479/0, test:native 113/0, build ok, CPU @48k/128 reverb 0.45 % chorus 0.56 %. Report planning/reports/NATIVE-builtin-fx-delay-reverb-chorus.md (Agent: claude-opus, Result: done); tempo-map wiring follow-up was queued as 3499ueb.
Next action: none; runner picks the next queue file. Manager: delete any stale queue copy of this task so it is not re-promoted again.
Failing: none (no code changed; no tests run for this closure)
Files in progress (uncommitted): none of mine. Pre-existing dirty paths (CODEX-LOG.md, planning/app/checks/*, planning/app/shots/*, deleted ALERT-A-stray-renderer-music-folder.md, etc.) left uncommitted.

# Task

Status: done
Output: already done (c6d74c9db)
Model: opus
Agents: claude-opus
Id: NATIVE-builtin-fx-delay-reverb-chorus
Release: 1.6.11
Lane: A
Size: medium
Depends: NATIVE-builtin-fx-live-and-export-wiring, ARCH-builtin-fx-format-v2-g4 (and `Approved: yes` in planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md)
Owns: native/audio-service/src/Dsp.h (delay, reverb sections + new modulation type), native/audio-service/src/RtEngine.h (tempo read for sync only), native/audio-service/CMakeLists.txt (test target only), src/shared/audioInserts.ts (appended params, new type, presets), assets/music/presets/inserts/, test/, docs/THIRD-PARTY-AUDIO.md
Must-not-touch: native/third_party, convolution reverb (3591), renderer UI (3589h)
Tests: typecheck; insert tests; `npm run test:native` via planning/hw.ps1 test-native (mm_dsp_test, mm_rt_test); full npm test + build before the last commit

## Goal
Time-based and modulation effects a musician expects: tempo-synced delay, a better algorithmic reverb, and chorus/flanger.

## Checkpoints
1. Delay tempo sync: params appended: sync off/on, note value (1/1 â€¦ 1/32, dotted, triplet), left/right offset. Synced time follows the engine's tempo map at the playhead (the same tempo source as the metronome/MIDI clock; no IPC on the audio thread), changes smoothly at tempo changes (no clicks: crossfade or interpolated read). Done when: fixtures show 1/8 at 120 BPM = 250.0 ms (Â±1 sample) and after a tempo change to 90 BPM = 333.33 ms, live and offline identical.
2. Algorithmic reverb: params appended to the existing `reverb` (defaults reproduce today's sound bit-identically): pre-delay 0â€“200 ms, decay time 0.2â€“20 s (RT60 target), low cut, high cut (on the wet), early/late balance. Own code (e.g. Schroeder/Moorer or FDN with a Householder matrix; cite public papers only). `heavy` buffers allocated outside the callback as today. Done when: (a) defaults bit-identical to the current reverb golden, (b) RT60 measured on an impulse within Â±15% of the decay setting at 1 s and 4 s, (c) no denormal CPU spike on a 30 s silence tail (CPU stays flat).
3. Chorus/flanger: new type `modulation` with mode chorus / flanger, rate (Hz or tempo-synced), depth, delay, feedback (flanger, Â±0.95), voices (chorus 1â€“4), stereo spread, mix. Fractional delay with interpolation; LFO phase reset deterministic at render start so offline == RT. Done when: fixtures show offline == RT bit-identical and flanger notch spacing matches the set delay.
4. Presets: Slap 1/16, Quarter echo, Ping-pong 1/8 dotted, Small room, Plate-ish, Large hall, Vocal chorus, Jet flanger. CPU per instance at 64/128/512 frames in the report (budget: reverb <= 4%, delay/modulation <= 1% of one core at 48 kHz/128).
5. THIRD-PARTY-AUDIO rows (own code; name any paper used). Report planning/reports/NATIVE-builtin-fx-delay-reverb-chorus.md, Status: done.

## Rules
RT audio: the tempo read must not wait on locks/IPC; senior-engineer reviews the tempo-source design once (sonnet). Golden/parity tests never weakened. No GPL code (e.g. Freeverb-derived GPL ports are refused; only public-domain/permissive references).

## Manager decisions (PLAN-DAW-built-in-effects, claude-opus 2026-11-12)
- The existing `reverb` keeps its type id; new params are appended with defaults that reproduce today's output, so old projects sound the same.
- Convolution reverb stays its own task (3591, 1.6.12).
