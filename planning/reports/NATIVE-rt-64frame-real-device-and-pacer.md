# NATIVE-rt-64frame-real-device-and-pacer (1.6.9, queue 3462fb)

Agent: claude-opus
Result: done (all 4 checkpoints done; 64-frame pass bar still not met: 1 h @64 77 misses / 0 overruns, down from 202; follow-up planning/queue/3462fc-NATIVE-rt-64frame-preemption-gaps.md)

Journey status: no journey stage touched (native test pacer, a new opt-in device soak test, a test guard); no UI, IPC protocol, engine render path or export pipeline change.

## What / why
The parent left 64 frames at 202 misses/h (target <= 10), every miss phase *schedule* (pacer woke late), engine <= 87 us. This task settles whether that is the device or the stand-in pacer.
1. cp1 real device: new `test/native/audioRtDeviceSoak.test.ts` (scripts `soak:rt:device:list`, `soak:rt:device` 600 s, `soak:rt:device:1h`, `soak:rt:device:144`) drives the real service with `--test-hooks`, lists every backend's default output with its real buffer list, opens 64 frames if offered and polls device xruns / callback overruns. This machine: **no 64-frame mode** (WASAPI exclusive 144..704, shared 480). Ran the smallest it offers instead: WASAPI exclusive 144 frames, 600 s: **0 xruns, 0 overruns**, CPU peak 5.07 %.
2. cp2 pacer variants (`native/audio-service/test/rt_test.cpp`): `pacer=event` (MMCSS ticker thread + auto-reset event, audio thread blocks like a WASAPI event callback; periods that pass without a block count as misses) and a `spin<us>` sweep. 240 s @64 on a quiet PC: timer spin333 14 misses, spin667 1, **spin1000 0**; event spin333 4, event spin1000 1 (start-up). 0 overruns everywhere.
3. cp3 default: periods under 2 ms spin 3/4 of the period (1000 us at 64); 128+ unchanged (period/4 capped at 2 ms). soak:rt 64/256/512/1024 0/0/0/0, 240 s @128 0, test:rt ALL PASSED. 1 h @64 (quiet): **77 misses / 0 overruns** (was 202/h), CPU peak 48.97 %, RAM flat 15.3 MB. Worst blocks: late starts 4.1-4.7 ms in pairs = the MMCSS thread did not run for 3-4 ms (preemption, not timer jitter), engine busy <= 59 us. Bar (<= 10/h) not met; not loosened.
4. Manager items: `test/polySynthNative.test.ts` stale guard now compares the binary against mm_synth_test's own sources (src/ and test/ headers + test/synth_test.cpp) instead of every file in src/ (Main.cpp is not compiled into it); the guard is not weakened for any file that can change that binary. docs/FLAKY.md row for the `audioServiceNative.test.ts:77` device-list failure.

Details and tables: docs/benchmarks/pro-readiness-1.6.9.md "64 frames: real device and pacer variants".

## Commits
- 295e29c6 cp1-2a: device soak test, pacer=event, polySynth guard, FLAKY row
- (this commit) cp2 results, cp3 default margin, benchmarks doc, report, log, follow-up 3462fc

## Tests (real output)
- `npm run build:native`: ok (rt_test.cpp rebuilt, all targets linked)
- `npm run test:rt`: ALL PASSED (before and after the default change)
- `npm run typecheck`: ok (no output)
- `node --import ./test/ts-hooks.mjs --test test/polySynthNative.test.ts`: 1/1 pass
- full `npm test`: tests 3078, pass 3077, fail 0, skipped 1
- `npm run test:native`: tests 71, pass 71, fail 0 (real Odyssey device at 44.1/48 kHz, shared 480 frames)
- Soaks (quiet PC: QUIET created, LANE-B-IDLE present before the first run): see the tables in the benchmarks doc. soak:rt 64/256/512/1024 0/0/0/0 misses, 0 overruns; soakbuf 240 128: 0/0.

## In-app checks
None (no UI change).

## Deviations
- cp1's "1 h if the 10 min run is clean" applies to a 64-frame device; the 144-frame stand-in run was clean, but no 1 h device run was made (manager 19:35: the 1 h @64 pacer run is the last soak of this task).
- planning/QUIET could not be moved to planning/_to_delete/ (mv, git mv and a node rename were refused in this session); listed under Manager: delete, as the manager note of 19:35 asked for it to go right after the 1 h run.
- Entry tree was dirty (many planning/app/shots/*.png, docs/MAP.md, docs/DAW-FEATURE-MATRIX.md, docs/THIRD-PARTY-AUDIO.md, .gitignore, planning files from other work); none of those were committed.

## Codex decisions
- 64-frame default = timer + 1000 us margin, not the event pacer: it measured best (0 in 240 s) and is the simpler of the two; `pacer=event` kept as an option for comparison.
- Default change limited to periods < 2 ms so 128+ pacing (already passing) is untouched by construction, then re-verified by running it.
- Real-device verdict for 64 frames stays **untested** (no 64-frame device here); the 144-frame exclusive run is reported as what it is, not as a 64-frame pass.

## Not done / follow-ups
- planning/queue/3462fc-NATIVE-rt-64frame-preemption-gaps.md: gap recorder (preempted vs running), core-affinity A/B, 1 h verdict, real 64-frame device.
- A real 64-frame device (USB interface or ASIO) run: needs hardware this PC lacks; `npm run soak:rt:device` does it unchanged when such a device is the default output.

## Manager: delete
- planning/QUIET (created by this task for the soaks; agents cannot delete/move it here)
