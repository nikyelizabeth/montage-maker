# QA-reference-production-real-device (1.6.9)
Agent: claude-opus
Result: done (step 11 PASS on the real device; step 10 disconnect path exercised, one real FAIL → follow-up 3462ic1 + review 3462ic11)

## Journey status (Music Video reference production, real device)
Steps 1, 4, 5, 7, 8, 9 PASS; 2, 3, 6 PARTIAL (unchanged NOT AVAILABLE YET findings); **10 FAIL (one check: no disconnect notice in the Music Video studio)**; **11 PASS**. No crash, no data loss: project hashes unchanged through the disconnect.

## What / why
Steps 10 (device disconnect) and 11 (deadline misses) had only run on the paced null clock. This task repeats them on the owner's Focusrite interface in QUIET mode.
- Harness (planning/app/checks/combined-e2e-journey.mjs): opt-in real device for steps 10/11. `--real-device=<output id or name part>` (forwarded by `hw.ps1 check`) or env `MM_E2E_REAL_DEVICE`; also `--real-backend` (default wasapi-shared) and `--real-buffer` (default 512). The device is opened through the normal setup API (`audio.devices` + `audio.open`). Without the option the harness behaves exactly as before. In real-device mode step 10 also checks the state is `disconnected` during unplug, `open` after replug, and that the Music Video studio shows some disconnect notice. Step 11 checks the device opened and reports PASS on zero misses.
- Codex decision: the done-when asked for the standard "Disconnected: ..." status text. That text exists only in the device setup dialog; the Music studio shows "Audio: unavailable. <reason>"; the Music Video studio shows none. So the check looks for any visible disconnect/unavailable notice in the Music Video studio, and its absence is reported as a FAIL with evidence. A detour into the Music studio was tried in run 2 and dropped: mounting it starts its own device open ("Audio: starting…") and loads the song into the engine (step 11 engine tracks 0 → 5). That changes the measurement.
- Codex decision: the env-prefix command form was refused in this session, so the CLI-argument form was added. Both forms work.

## Device (re-read before the run, `hw.ps1 devices`, 2026-11-10 01:57 PT)
`USB\VID_1235&PID_8211` "Scarlett Solo USB" (3rd-gen family Solo, not the 2i2 PID_8210: owner confirmation still open from HW-scarlett-2i2-inventory), driver Focusrite Usb 4.65.5.658 (2020-06-01); endpoints "Speakers (Focusrite Usb Audio)" and "Analogue 1 + 2 (Focusrite Usb Audio)". The app opened WASAPI shared "Speakers (Focusrite Usb Audio)", 48 kHz, 512 requested → 441 frames, output latency 9.2 ms. No driver, firmware or device setting was changed.

## QUIET mode
planning/QUIET created 2026-11-10 ~02:00 PT. planning/LANE-B-IDLE appeared before any real-device run. All three real-device runs happened while lane B was idle and no build or test was running in lane A.

## Results (final clean run, run 3; `hw.ps1 check planning/app/checks/combined-e2e-journey.mjs --real-device=Focusrite`)
`62/63 checks passed`
- Step 10: `"during":{"state":"disconnected","reason":"device removed (simulated)","status":null}`, `"afterState":{"state":"open","reason":"device reconnected"}`, playing0 70560 → playing1 447892 samples, clockSource `device`, xruns 0, hashes unchanged. FAIL check: `Music Video studio tells the person about the disconnect` → `"notice":{"inCombined":null}`.
- Step 11: 9.996 s on the device clock, delta `{"callbackOverruns":0,"lateCommands":0,"missingFrames":0,"xruns":0,"blocks":1201}`, cpuPeak 0.0016; memory renderer 20/20 MB, main 132/132 MB, service 29/29 MB; engine tracks 0 (known 1.6.12 finding: the counters cover an empty graph on the real device).
- Run 1 (before the notice probe): 61/62; step 11 delta also all 0 over 1204 blocks; the only failure was the status-text check (`status: null`).
- Run 2 (Music studio detour, dropped): 62/64. Step 11 was again 0 misses over 1203 blocks with 5 engine tracks; that is one real-device data point with the song loaded. The Music studio read "Audio: starting…" after 0.8 s.

## Tests
- `npm run typecheck`: clean (`> tsc --noEmit`, no output).
- `node --import ./test/ts-hooks.mjs --test test/combinedJourney.test.ts`: `tests 6, pass 6, fail 0`.
- Harness without a real device (checkpoint 1): `58/58 checks passed` (steps 10/11 PARTIAL on the null clock as before).
- Full `npm test`/build not run: harness + report only, no product code changed.

## Commits
- 18118fa4 checkpoint 1 (harness opt-in, 58/58 without it)
- (this commit) checkpoints 2-3: CLI arg form, notice check, report, benchmark row, follow-ups

## Follow-ups
- planning/queue/3462ic1-FIX-music-video-device-disconnect-notice.md: show the standard audio status in the Music Video studio on disconnect.
- planning/queue/3462ic11-UIREVIEW-FIX-music-video-device-disconnect-notice.md: its UI review.
- Owner: confirm Solo (PID_8211) vs 2i2 as the QA device (from HW-scarlett-2i2-inventory, still open).

## Manager: move
- **planning/QUIET → planning/_to_delete/** (ends QUIET mode; lane B stays idle until it is moved). `mv` and `powershell Move-Item` were refused in this session.

## Deviations
- The "standard Disconnected: status text" done-when was replaced by "any visible notice in the Music Video studio" (reason above); its failure is the follow-up.
